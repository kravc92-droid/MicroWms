namespace Procurement.Infrastructure.Persistence;

public class RolePermission
{
    public Guid RoleId { get; set; }
    public string Permission { get; set; } = default!;
}
