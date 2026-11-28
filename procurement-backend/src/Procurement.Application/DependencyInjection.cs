using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using Procurement.Application.Abstractions;
using Procurement.Application.Requests;
using Procurement.Application.Validation;

namespace Procurement.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services, bool approvalRequired)
    {
        services.AddSingleton(TimeProvider.System);
        services.AddValidatorsFromAssemblyContaining<CreateRequestCommandValidator>();

        services.AddScoped<RequestHandlerDeps>(sp => new RequestHandlerDeps(
            sp.GetRequiredService<IApplicationDbContext>(),
            sp.GetRequiredService<ICurrentUser>(),
            sp.GetRequiredService<IPermissionChecker>(),
            sp.GetRequiredService<TimeProvider>(),
            sp.GetRequiredService<IUserDirectory>(),
            sp.GetRequiredService<IRequestNumberGenerator>(),
            approvalRequired));

        services.AddScoped<CreateRequestCommand.Handler>();
        services.AddScoped<UpdateRequestCommand.Handler>();
        services.AddScoped<SubmitRequestCommand.Handler>();
        services.AddScoped<CancelRequestCommand.Handler>();
        services.AddScoped<TakeInWorkCommand.Handler>();
        services.AddScoped<ApproveRequestCommand.Handler>();
        services.AddScoped<RejectRequestCommand.Handler>();
        services.AddScoped<ItemCommand.MarkOrderedHandler>();
        services.AddScoped<ItemCommand.MarkDeliveredHandler>();
        services.AddScoped<ItemCommand.CancelHandler>();
        services.AddScoped<AddCommentCommand.Handler>();
        services.AddScoped<EditCommentCommand.Handler>();
        services.AddScoped<GetMyRequestsQuery.Handler>();
        services.AddScoped<GetQueueQuery.Handler>();
        services.AddScoped<GetRequestByIdQuery.Handler>();

        services.AddScoped<Admin.CreateUserHandler>();
        services.AddScoped<Admin.UpdateUserHandler>();
        services.AddScoped<Admin.ListUsersHandler>();
        services.AddScoped<Admin.ListDepartmentsHandler>();
        services.AddScoped<Admin.CreateDepartmentHandler>();
        services.AddScoped<Admin.RenameDepartmentHandler>();
        services.AddScoped<Admin.ListRolesHandler>();
        services.AddScoped<Admin.SetRolePermissionsHandler>();
        services.AddScoped<Admin.GetAuditLogHandler>();

        return services;
    }
}
