using Microsoft.AspNetCore.Identity;

namespace Procurement.Infrastructure.Identity;

public class ApplicationUser : IdentityUser<Guid>
{
    public string DisplayName { get; set; } = default!;
    public Guid? DepartmentId { get; set; }
}
