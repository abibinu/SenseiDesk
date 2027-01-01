using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using Npgsql;
using QuestPDF.Infrastructure;
using SenseiDesk.API.Data;
using SenseiDesk.API.Hubs;
using SenseiDesk.API.Services;

QuestPDF.Settings.License = LicenseType.Community;

var builder = WebApplication.CreateBuilder(args);

// Database (PostgreSQL via Npgsql)
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("Connection string 'DefaultConnection' is not configured.");

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(connectionString));

// Application Services
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IBranchService, BranchService>();
builder.Services.AddScoped<IStudentService, StudentService>();
builder.Services.AddScoped<IAttendanceService, AttendanceService>();
builder.Services.AddScoped<IUserService, UserService>();
builder.Services.AddScoped<IBeltRankService, BeltRankService>();
builder.Services.AddScoped<IBeltGradingService, BeltGradingService>();
builder.Services.AddScoped<IFeeService, FeeService>();
builder.Services.AddHttpContextAccessor();
builder.Services.AddMemoryCache();
builder.Services.AddScoped<ICallerScopeService, CallerScopeService>();
builder.Services.AddScoped<IWkfScoringService, WkfScoringService>();
builder.Services.AddScoped<ITournamentService, TournamentService>();
builder.Services.AddScoped<IPortalService, PortalService>();
builder.Services.AddScoped<INoticeService, NoticeService>();
builder.Services.AddScoped<INotificationService, NotificationService>();
builder.Services.AddScoped<ISuggestionService, SuggestionService>();
builder.Services.AddSingleton<VapidRuntimeOptions>();
builder.Services.AddScoped<IEmailService, SmtpEmailService>();
builder.Services.AddScoped<IWebPushService, WebPushService>();
builder.Services.AddScoped<IReminderDispatcher, ReminderDispatcher>();
builder.Services.AddHostedService<DailyReminderBackgroundService>();
builder.Services.AddSignalR();

// JWT Bearer Authentication
var jwtKey = builder.Configuration["Jwt:Key"]
    ?? throw new InvalidOperationException("Configuration value 'Jwt:Key' is not configured.");
if (string.IsNullOrWhiteSpace(jwtKey) || Encoding.UTF8.GetByteCount(jwtKey) < 32)
{
    throw new InvalidOperationException("Configuration value 'Jwt:Key' must be at least 32 bytes (256 bits).");
}

if (!builder.Environment.IsDevelopment() &&
    (jwtKey.Contains("ChangeInProd", StringComparison.OrdinalIgnoreCase) ||
     jwtKey.Contains("CHANGE_ME", StringComparison.OrdinalIgnoreCase) ||
     jwtKey.Contains("PLACEHOLDER", StringComparison.OrdinalIgnoreCase)))
{
    throw new InvalidOperationException(
        "Configuration value 'Jwt:Key' cannot use a development or placeholder value outside Development.");
}

var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "SenseiDesk.API";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "SenseiDesk.Client";

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtIssuer,
            ValidAudience = jwtAudience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ClockSkew = TimeSpan.Zero
        };

        options.Events = new JwtBearerEvents
        {
            // Immediately revoke existing JWTs when a user/student is deactivated, role changes, or password resets,
            // and cache the resolved CallerScope for the rest of the request.
            OnTokenValidated = async context =>
            {
                var idClaim = context.Principal?.FindFirst(ClaimTypes.NameIdentifier)?.Value
                    ?? context.Principal?.FindFirst("sub")?.Value;
                if (!Guid.TryParse(idClaim, out var userId))
                {
                    context.Fail("Invalid user identifier claim.");
                    return;
                }

                var roleClaim = context.Principal?.FindFirst(ClaimTypes.Role)?.Value;
                var tokenVersionClaim = context.Principal?.FindFirst("tokenVersion")?.Value;
                if (string.IsNullOrEmpty(roleClaim) || !int.TryParse(tokenVersionClaim, out var tokenVersion))
                {
                    context.Fail("Token is missing required role or version claims.");
                    return;
                }

                var db = context.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
                var dbUser = await db.Users
                    .AsNoTracking()
                    .Where(u => u.Id == userId && u.IsActive && (u.Student == null || u.Student.IsActive))
                    .Select(u => new
                    {
                        u.Role,
                        u.TokenVersion,
                        u.BranchId,
                        u.StudentId,
                        StudentBranchId = u.Student != null ? u.Student.BranchId : (Guid?)null,
                        AssignedIds = u.InstructorAssignments.Select(a => a.BranchId).ToList()
                    })
                    .FirstOrDefaultAsync(context.HttpContext.RequestAborted);

                if (dbUser is null)
                {
                    context.Fail("User account or linked student profile is inactive.");
                    return;
                }

                if (!string.Equals(dbUser.Role, roleClaim, StringComparison.Ordinal) ||
                    dbUser.TokenVersion != tokenVersion)
                {
                    context.Fail("Token has been revoked due to a role or credential change.");
                    return;
                }

                context.HttpContext.Items[CallerScopeService.HttpContextItemKey] = CallerScopeService.BuildScope(
                    userId,
                    dbUser.Role,
                    dbUser.BranchId,
                    dbUser.StudentId,
                    dbUser.StudentBranchId,
                    dbUser.AssignedIds);
            }
        };
    });

builder.Services.AddAuthorization();

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("login", httpContext =>
    {
        var ip = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: ip,
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            });
    });

    options.OnRejected = async (context, cancellationToken) =>
    {
        context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
        context.HttpContext.Response.ContentType = "application/problem+json";
        var problem = new ProblemDetails
        {
            Status = StatusCodes.Status429TooManyRequests,
            Title = "Too many login attempts",
            Detail = "Rate limit exceeded. Please wait a minute before trying again."
        };
        await context.HttpContext.Response.WriteAsJsonAsync(problem, cancellationToken);
    };
});

// CORS for Vite Frontend
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:5173", "https://localhost:5173"];

builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendCors", policy =>
    {
        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

// Controllers, RFC 7807 ProblemDetails, and OpenAPI/Swagger
builder.Services.AddControllers();
builder.Services.AddProblemDetails();
builder.Services.AddOpenApi(options =>
{
    options.AddDocumentTransformer((document, _, _) =>
    {
        document.Components ??= new OpenApiComponents();
        document.Components.SecuritySchemes ??= new Dictionary<string, IOpenApiSecurityScheme>();
        document.Components.SecuritySchemes["Bearer"] = new OpenApiSecurityScheme
        {
            Type = SecuritySchemeType.Http,
            Scheme = "bearer",
            BearerFormat = "JWT",
            In = ParameterLocation.Header,
            Description = "Enter your JWT token (without 'Bearer ' prefix)."
        };

        document.Security ??= [];
        document.Security.Add(new OpenApiSecurityRequirement
        {
            [new OpenApiSecuritySchemeReference("Bearer", document)] = []
        });

        return Task.CompletedTask;
    });
});

var app = builder.Build();

// Ensure VAPID keys are initialized (or logged once in dev) on startup
app.Services.GetRequiredService<VapidRuntimeOptions>();

app.UseExceptionHandler(exceptionApp =>
{
    exceptionApp.Run(async context =>
    {
        var exception = context.Features.Get<IExceptionHandlerFeature>()?.Error;
        var problemService = context.RequestServices.GetService<IProblemDetailsService>();

        var isConcurrencyConflict = exception is DbUpdateConcurrencyException;
        var isUniqueViolation = exception is DbUpdateException dbEx &&
            FindPostgresException(dbEx)?.SqlState == PostgresErrorCodes.UniqueViolation;

        var statusCode = isConcurrencyConflict || isUniqueViolation
            ? StatusCodes.Status409Conflict
            : StatusCodes.Status500InternalServerError;

        var problem = new ProblemDetails
        {
            Status = statusCode,
            Title = isConcurrencyConflict
                ? "Concurrency conflict"
                : isUniqueViolation
                    ? "Duplicate record"
                    : "An unexpected error occurred",
            Detail = isConcurrencyConflict
                ? "This record was modified by another request. Please refresh and try again."
                : isUniqueViolation
                    ? "A duplicate record already exists."
                    : "The server encountered an error while processing your request."
        };

        context.Response.StatusCode = statusCode;
        context.Response.ContentType = "application/problem+json";

        if (problemService is not null)
        {
            await problemService.WriteAsync(new ProblemDetailsContext
            {
                HttpContext = context,
                ProblemDetails = problem
            });
        }
        else
        {
            await context.Response.WriteAsJsonAsync(problem);
        }
    });
});

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/openapi/v1.json", "SenseiDesk API v1");
    });
}

if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}
app.UseCors("FrontendCors");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapHub<TournamentHub>("/hubs/tournament");

await DbSeeder.SeedAsync(app.Services);

app.Run();

static PostgresException? FindPostgresException(Exception? ex)
{
    while (ex is not null)
    {
        if (ex is PostgresException pgEx)
        {
            return pgEx;
        }

        ex = ex.InnerException;
    }

    return null;
}
