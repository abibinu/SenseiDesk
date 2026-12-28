using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using SenseiDesk.API.Data;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Auth;

namespace SenseiDesk.API.Services;

public class AuthService(AppDbContext dbContext, IConfiguration configuration) : IAuthService
{
    public async Task<LoginResponseDto?> LoginAsync(LoginRequestDto request, CancellationToken cancellationToken = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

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
            return null;
        }

        var assignedBranches = ResolveAssignedBranches(user);
        var (token, expiresAt) = GenerateJwtToken(user, assignedBranches);

        return new LoginResponseDto
        {
            Token = token,
            ExpiresAt = expiresAt,
            User = MapToProfile(user, assignedBranches)
        };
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
