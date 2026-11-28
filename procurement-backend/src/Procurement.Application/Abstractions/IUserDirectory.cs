namespace Procurement.Application.Abstractions;

public record UserInfo(
    Guid Id,
    string UserName,
    string DisplayName,
    string? Email,
    Guid? DepartmentId,
    IReadOnlyList<string> Roles);

public interface IUserDirectory
{
    Task<UserInfo?> FindByIdAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<Guid?> GetDepartmentIdAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<UserInfo>> ListAsync(CancellationToken cancellationToken = default);

    Task<IReadOnlyDictionary<Guid, string>> GetNamesAsync(IReadOnlyCollection<Guid> userIds, CancellationToken cancellationToken = default);
    Task<Guid> CreateAsync(string userName, string password, string displayName, string? email, Guid? departmentId, IReadOnlyCollection<string> roles, CancellationToken cancellationToken = default);
    Task SetRolesAsync(Guid userId, IReadOnlyCollection<string> roles, CancellationToken cancellationToken = default);
    Task SetPasswordAsync(Guid userId, string password, CancellationToken cancellationToken = default);
    Task SetDepartmentAsync(Guid userId, Guid? departmentId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<string>> ListRoleNamesAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyDictionary<string, IReadOnlyList<string>>> GetRolePermissionsAsync(CancellationToken cancellationToken = default);
    Task SetRolePermissionsAsync(string roleName, IReadOnlyCollection<string> permissions, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<string>> GetPermissionsAsync(Guid userId, CancellationToken cancellationToken = default);
}
