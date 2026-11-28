namespace Procurement.Application.Abstractions;

public interface IPermissionChecker
{
    Task<IReadOnlySet<string>> GetPermissionsAsync(Guid userId, CancellationToken cancellationToken = default);
    bool Has(IReadOnlySet<string> permissions, string permission);
    Task<bool> HasAsync(Guid userId, string permission, CancellationToken cancellationToken = default);
}
