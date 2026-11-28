using Microsoft.EntityFrameworkCore;
using Procurement.Domain.Entities;
using Procurement.Application.Abstractions;
using Procurement.Domain.Enums;
using Procurement.Infrastructure.Auth;
using Procurement.Infrastructure.Persistence;
using Xunit;

namespace Procurement.Tests.Infrastructure;

public class AuditInterceptorTests
{
    private static ProcurementDbContext CreateContext(out Microsoft.Data.Sqlite.SqliteConnection connection)
    {
        connection = new Microsoft.Data.Sqlite.SqliteConnection("DataSource=:memory:");
        connection.Open();

        var options = new DbContextOptionsBuilder<ProcurementDbContext>()
            .UseSqlite(connection)
            .Options;

        var db = new ProcurementDbContext(options, new AuditSaveChangesInterceptor(new StaticCurrentUser()));
        db.Database.EnsureCreated();
        return db;
    }

    [Fact]
    public async Task CreateRequest_WritesAuditEntry()
    {
        var db = CreateContext(out var connection);

        var request = PurchaseRequest.Create(
            "ЗК-2026-00001",
            "Тест",
            RequestPriority.Normal,
            new DateOnly(2026, 12, 31),
            Guid.NewGuid(),
            Guid.NewGuid(),
            DateTime.UtcNow,
            [("Позиция", null, null, 1m, "шт", null)]);

        db.PurchaseRequests.Add(request);
        await db.SaveChangesAsync();

        var auditEntry = await db.AuditLogs.SingleAsync(a => a.EntityType == nameof(PurchaseRequest));
        Assert.Equal("create", auditEntry.Action);
        Assert.Equal(2, await db.AuditLogs.CountAsync());
        Assert.Equal(request.Id.ToString(), auditEntry.EntityId);
        Assert.NotNull(auditEntry.IpAddress);

        await db.DisposeAsync();
        await connection.DisposeAsync();
    }

    [Fact]
    public async Task UpdateTitle_WritesChangeWithOldAndNew()
    {
        var db = CreateContext(out var connection);

        var department = new Department("Производство");
        db.Departments.Add(department);
        await db.SaveChangesAsync();

        department.Rename("Цех №1");
        await db.SaveChangesAsync();

        var auditEntry = await db.AuditLogs
            .Where(a => a.Action == "update")
            .SingleAsync();

        Assert.Equal(nameof(Department), auditEntry.EntityType);
        Assert.Contains("Name", auditEntry.Changes);
        Assert.Contains("from", auditEntry.Changes);
        Assert.Contains("to", auditEntry.Changes);

        await db.DisposeAsync();
        await connection.DisposeAsync();
    }

    [Fact]
    public async Task SoftDeletedDepartment_IsFilteredOut()
    {
        var db = CreateContext(out var connection);

        var department = new Department("Закупки");
        db.Departments.Add(department);
        await db.SaveChangesAsync();

        await db.Database.ExecuteSqlRawAsync("UPDATE departments SET IsDeleted = 1");
        db.ChangeTracker.Clear();

        var visible = await db.Departments.ToListAsync();
        Assert.Empty(visible);

        await db.DisposeAsync();
        await connection.DisposeAsync();
    }

    private class StaticCurrentUser : ICurrentUser
    {
        public Guid? UserId { get; } = Guid.NewGuid();
        public string? UserName { get; } = "test";
        public string? IpAddress { get; } = "127.0.0.1";
        public Guid CorrelationId { get; } = Guid.NewGuid();
    }
}
