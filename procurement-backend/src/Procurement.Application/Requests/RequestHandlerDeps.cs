using Procurement.Application.Abstractions;

namespace Procurement.Application.Requests;

public record RequestHandlerDeps(
    IApplicationDbContext Db,
    ICurrentUser CurrentUser,
    IPermissionChecker Permissions,
    TimeProvider Time,
    IUserDirectory UserDirectory,
    IRequestNumberGenerator NumberGenerator,
    bool ApprovalRequired);
