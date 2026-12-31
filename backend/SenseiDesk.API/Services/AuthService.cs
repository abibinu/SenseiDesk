using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.IdentityModel.Tokens;
using SenseiDesk.API.Data;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Auth;

namespace SenseiDesk.API.Services;

public class AuthService(
    AppDbContext dbContext,
    IConfiguration configuration,
    IMemoryCache memoryCache) : IAuthService
{
    private const int MaxFailedLoginAttempts = 10;
    private static readonly TimeSpan FailedLoginWindow = TimeSpan.FromMinutes(15);
    private static readonly object FailedAttemptLock = new();

    private sealed record FailedLoginState(int Count, DateTimeOffset ExpiresAtUtc);

    public async Task<LoginResponseDto?> LoginAsync(LoginRequestDto request, CancellationToken cancellationToken = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var cacheKey = $"login_fail:{normalizedEmail}";

        if (IsAccountThrottled(cacheKey))
        {
            return null;
        }

        var user = await dbContext.Users
            .AsNoTracking()
            .Include(u => u.Branch)
            .Include(u => u.Student)
                .ThenInclude(s => s!.Branch)
            .Include(u => u.InstructorAssignments)
                .ThenInclude(a => a.Branch)
            .FirstOrDefaultAsync(
                u => u.Email.ToLower() == normalizedEmail && u.IsActive && (u.Student == null || u.Student.IsActive),
                cancellationToken);

        if (user is null || !BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
        {
            RecordFailedAttempt(cacheKey);
            return null;
        }

        memoryCache.Remove(cacheKey);

        var assignedBranches = ResolveAssignedBranches(user);
        var (token, expiresAt) = GenerateJwtToken(user, assignedBranches);

        return new LoginResponseDto
        {
            Token = token,
            ExpiresAt = expiresAt,
            User = MapToProfile(user, assignedBranches)
        };
    }

    private bool IsAccountThrottled(string cacheKey)
    {
        return memoryCache.TryGetValue<FailedLoginState>(cacheKey, out var state) &&
            state is not null &&
            state.Count >= MaxFailedLoginAttempts &&
            state.ExpiresAtUtc > DateTimeOffset.UtcNow;
    }

    private void RecordFailedAttempt(string cacheKey)
    {
        lock (FailedAttemptLock)
        {
            var now = DateTimeOffset.UtcNow;
            var state = memoryCache.TryGetValue<FailedLoginState>(cacheKey, out var existing) &&
                existing is not null &&
                existing.ExpiresAtUtc > now
                ? new FailedLoginState(existing.Count + 1, existing.ExpiresAtUtc)
                : new FailedLoginState(1, now.Add(FailedLoginWindow));

            memoryCache.Set(cacheKey, state, state.ExpiresAtUtc);
        }
    }

    public async Task<UserProfileDto?> GetCurrentUserAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await dbContext.Users
            .AsNoTracking()
            .Include(u => u.Branch)
            .Include(u => u.Student)
                .ThenInclude(s => s!.Branch)
            .Include(u => u.InstructorAssignments)
                .ThenInclude(a => a.Branch)
            .FirstOrDefaultAsync(
                u => u.Id == userId && u.IsActive && (u.Student == null || u.Student.IsActive),
                cancellationToken);

        if (user is null)
        {
            return null;
        }

        var assignedBranches = ResolveAssignedBranches(user);
        return MapToProfile(user, assignedBranches);
    }

    private (string Token, DateTime ExpiresAt) GenerateJwtToken(User user, List<AssignedBranchDto> assignedBranches)
    {
        var jwtKey = configuration["Jwt:Key"]
            ?? throw new InvalidOperationException("Configuration value 'Jwt:Key' is missing.");
        var issuer = configuration["Jwt:Issuer"] ?? "SenseiDesk.API";
        var audience = configuration["Jwt:Audience"] ?? "SenseiDesk.Client";
        var expiryMinutes = configuration.GetValue<int?>("Jwt:ExpiryMinutes") ?? 60;

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var expiresAt = DateTime.UtcNow.AddMinutes(expiryMinutes);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(JwtRegisteredClaimNames.Email, user.Email),
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Name, user.FullName),
            new(ClaimTypes.Role, user.Role),
            new("tokenVersion", user.TokenVersion.ToString())
        };

        foreach (var branch in assignedBranches)
        {
            claims.Add(new Claim("branchId", branch.Id.ToString()));
        }

        if (user.StudentId.HasValue)
        {
            claims.Add(new Claim("studentId", user.StudentId.Value.ToString()));
        }

        var token = new JwtSecurityToken(
            issuer: issuer,
            audience: audience,
            claims: claims,
            expires: expiresAt,
            signingCredentials: credentials);

        return (new JwtSecurityTokenHandler().WriteToken(token), expiresAt);
    }

    private static List<AssignedBranchDto> ResolveAssignedBranches(User user)
    {
        if (user.Student is not null)
        {
            return [new AssignedBranchDto { Id = user.Student.BranchId, Name = user.Student.Branch.Name }];
        }

        var branches = user.InstructorAssignments
            .Where(a => a.Branch is not null)
            .Select(a => new AssignedBranchDto { Id = a.BranchId, Name = a.Branch.Name })
            .ToList();

        if (branches.Count == 0 && user.BranchId.HasValue && user.Branch is not null)
        {
            branches.Add(new AssignedBranchDto { Id = user.BranchId.Value, Name = user.Branch.Name });
        }

        return branches
            .GroupBy(b => b.Id)
            .Select(g => g.First())
            .OrderBy(b => b.Name)
            .ToList();
    }

    private static UserProfileDto MapToProfile(User user, List<AssignedBranchDto> assignedBranches) => new()
    {
        Id = user.Id,
        FullName = user.FullName,
        Email = user.Email,
        PhoneNumber = user.PhoneNumber,
        Role = user.Role,
        BranchId = assignedBranches.FirstOrDefault()?.Id ?? user.BranchId,
        BranchIds = assignedBranches.Select(b => b.Id).ToList(),
        AssignedBranches = assignedBranches,
        IsActive = user.IsActive,
        CreatedAt = user.CreatedAt
    };
}
