namespace Procurement.Application.Abstractions;

public interface IJwtTokenGenerator
{
    string GenerateToken(Guid userId, string userName, string displayName, IReadOnlyCollection<string> roles, IReadOnlyCollection<string> permissions);
    DateTime UtcNow { get; }
}
