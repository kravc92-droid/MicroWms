using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Procurement.Application.Abstractions;
using Procurement.Application.Dto;
using Procurement.Application.Requests;
using Procurement.Domain.Entities;
using Procurement.Domain.Enums;
using Procurement.Infrastructure.Persistence;
using Xunit;

namespace Procurement.Tests.Application;

public class CommentFlowTests
{
    private sealed class TestCurrentUser(Guid id) : ICurrentUser
    {
        public Guid? UserId { get; } = id;
        public string? UserName { get; } = "test";
        public string? IpAddress { get; } = "127.0.0.1";
        public Guid CorrelationId { get; } = Guid.NewGuid();
    }

    private sealed class AllowAllPermissions : IPermissionChecker
    {
        public Task<IReadOnlySet<string>> GetPermissionsAsync(Guid userId, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlySet<string>>(new HashSet<string>(["comments.add", "requests.viewAll"]));
        public bool Has(IReadOnlySet<string> permissions, string permission) => permissions.Contains(permission);
        public Task<bool> HasAsync(Guid userId, string permission, CancellationToken cancellationToken = default) => Task.FromResult(true);
    }

    private sealed class StubUserDirectory : IUserDirectory
    {
        public Task<UserInfo?> FindByIdAsync(Guid userId, CancellationToken cancellationToken = default) => Task.FromResult<UserInfo?>(null);
        public Task<Guid?> GetDepartmentIdAsync(Guid userId, CancellationToken cancellationToken = default) => Task.FromResult<Guid?>(null);
        public Task<IReadOnlyList<UserInfo>> ListAsync(CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<UserInfo>>([]);
        public Task<IReadOnlyDictionary<Guid, string>> GetNamesAsync(IReadOnlyCollection<Guid> userIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyDictionary<Guid, string>>(userIds.ToDictionary(u => u, u => "Тестов Т."));
        public Task<Guid> CreateAsync(string userName, string password, string displayName, string? email, Guid? departmentId, IReadOnlyCollection<string> roles, CancellationToken cancellationToken = default) => throw new NotImplementedException();
        public Task SetRolesAsync(Guid userId, IReadOnlyCollection<string> roles, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task SetPasswordAsync(Guid userId, string password, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task SetDepartmentAsync(Guid userId, Guid? departmentId, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task<IReadOnlyList<string>> ListRoleNamesAsync(CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<string>>([]);
        public Task<IReadOnlyDictionary<string, IReadOnlyList<string>>> GetRolePermissionsAsync(CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyDictionary<string, IReadOnlyList<string>>>(new Dictionary<string, IReadOnlyList<string>>());
        public Task SetRolePermissionsAsync(string roleName, IReadOnlyCollection<string> permissions, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task<IReadOnlyList<string>> GetPermissionsAsync(Guid userId, CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<string>>([]);
    }

    private sealed class StubNumberGenerator : IRequestNumberGenerator
    {
        public Task<string> GenerateNextAsync(DateTime nowUtc, CancellationToken cancellationToken = default) => Task.FromResult("ЗК-2026-00001");
    }

    private static ProcurementDbContext CreateContext(out Microsoft.Data.Sqlite.SqliteConnection connection)
    {
        connection = new Microsoft.Data.Sqlite.SqliteConnection("DataSource=:memory:");
        connection.Open();
        var options = new DbContextOptionsBuilder<ProcurementDbContext>()
            .UseSqlite(connection)
            .Options;
        var db = new ProcurementDbContext(options, new Procurement.Infrastructure.Persistence.AuditSaveChangesInterceptor(new TestCurrentUser(Guid.NewGuid())));
        db.Database.EnsureCreated();
        return db;
    }

    private static RequestHandlerDeps Deps(ProcurementDbContext db, Guid userId) => new(
        db,
        new TestCurrentUser(userId),
        new AllowAllPermissions(),
        TimeProvider.System,
        new StubUserDirectory(),
        new StubNumberGenerator(),
        ApprovalRequired: false);

    [Fact]
    public async Task AddComment_PersistsAndAppearsInDetails()
    {
        var userId = Guid.NewGuid();
        var db = CreateContext(out var connection);
        var deps = Deps(db, userId);

        var request = PurchaseRequest.Create(
            "ЗК-2026-00001",
            "Тест",
            RequestPriority.Normal,
            new DateOnly(2026, 12, 31),
            Guid.NewGuid(),
            userId,
            DateTime.UtcNow,
            [("Позиция", null, null, 1m, "шт", null)]);
        db.PurchaseRequests.Add(request);
        await db.SaveChangesAsync();

        await new AddCommentCommand.Handler(deps)
            .Handle(new AddCommentCommand(request.Id, null, "  Привет, закупщик!  "), CancellationToken.None);

        db.ChangeTracker.Clear();
        var reloaded = await db.PurchaseRequests.Include(r => r.Comments).SingleAsync(r => r.Id == request.Id);
        var comment = Assert.Single(reloaded.Comments);
        Assert.Equal("Привет, закупщик!", comment.Text);

        var detail = await new GetRequestByIdQuery.Handler(deps)
            .Handle(new GetRequestByIdQuery(request.Id), CancellationToken.None);
        var commentDto = Assert.Single(detail.Comments);
        Assert.Equal("Привет, закупщик!", commentDto.Text);

        await db.RequestEvents
            .SingleAsync(e => e.RequestId == request.Id && e.EventType.ToString() == "CommentAdded");

        await db.DisposeAsync();
        await connection.DisposeAsync();
    }
}
