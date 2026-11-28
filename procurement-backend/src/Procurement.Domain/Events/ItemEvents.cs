using Procurement.Domain.Common;

namespace Procurement.Domain.Events;

public record ItemOrderedEvent(
    Guid UserId,
    DateTime OccurredAtUtc,
    Guid RequestId,
    Guid ItemId,
    string ItemName,
    string Supplier,
    string? SupplierOrderNo) : IDomainEvent;

public record ItemDeliveredEvent(Guid UserId, DateTime OccurredAtUtc, Guid RequestId, Guid ItemId, string ItemName) : IDomainEvent;

public record ItemCancelledEvent(
    Guid UserId,
    DateTime OccurredAtUtc,
    Guid RequestId,
    Guid ItemId,
    string ItemName,
    string Reason) : IDomainEvent;

public record CommentAddedEvent(Guid UserId, DateTime OccurredAtUtc, Guid RequestId, Guid? ItemId, Guid CommentId) : IDomainEvent;
