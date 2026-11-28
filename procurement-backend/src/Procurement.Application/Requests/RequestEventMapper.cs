using System.Text.Json;
using Procurement.Domain.Common;
using Procurement.Domain.Entities;
using Procurement.Domain.Enums;
using Procurement.Domain.Events;

namespace Procurement.Application.Requests;

public static class RequestEventMapper
{
    private static readonly JsonSerializerOptions PayloadOptions = new(JsonSerializerDefaults.Web);

    public static RequestEvent Map(IDomainEvent domainEvent) => domainEvent switch
    {
        RequestCreatedEvent e => new RequestEvent(
            e.RequestId, null, e.UserId, RequestEventType.Created,
            JsonSerializer.Serialize(new { e.Number }, PayloadOptions), e.OccurredAtUtc),

        RequestUpdatedEvent e => new RequestEvent(
            e.RequestId, null, e.UserId, RequestEventType.Updated, "{}", e.OccurredAtUtc),

        RequestSubmittedEvent e => new RequestEvent(
            e.RequestId, null, e.UserId, RequestEventType.Submitted,
            JsonSerializer.Serialize(new { e.Number }, PayloadOptions), e.OccurredAtUtc),

        RequestApprovedEvent e => new RequestEvent(
            e.RequestId, null, e.UserId, RequestEventType.Approved,
            JsonSerializer.Serialize(new { e.Number, e.Auto }, PayloadOptions), e.OccurredAtUtc),

        RequestRejectedEvent e => new RequestEvent(
            e.RequestId, null, e.UserId, RequestEventType.Rejected,
            JsonSerializer.Serialize(new { e.Number, e.Reason }, PayloadOptions), e.OccurredAtUtc),

        RequestTakenInWorkEvent e => new RequestEvent(
            e.RequestId, null, e.UserId, RequestEventType.TakenInWork,
            JsonSerializer.Serialize(new { e.Number }, PayloadOptions), e.OccurredAtUtc),

        RequestCancelledEvent e => new RequestEvent(
            e.RequestId, null, e.UserId, RequestEventType.Cancelled,
            JsonSerializer.Serialize(new { e.Number, e.Reason }, PayloadOptions), e.OccurredAtUtc),

        ItemOrderedEvent e => new RequestEvent(
            e.RequestId, e.ItemId, e.UserId, RequestEventType.ItemOrdered,
            JsonSerializer.Serialize(new { e.ItemName, e.Supplier, e.SupplierOrderNo }, PayloadOptions), e.OccurredAtUtc),

        ItemDeliveredEvent e => new RequestEvent(
            e.RequestId, e.ItemId, e.UserId, RequestEventType.ItemDelivered,
            JsonSerializer.Serialize(new { e.ItemName }, PayloadOptions), e.OccurredAtUtc),

        ItemCancelledEvent e => new RequestEvent(
            e.RequestId, e.ItemId, e.UserId, RequestEventType.ItemCancelled,
            JsonSerializer.Serialize(new { e.ItemName, e.Reason }, PayloadOptions), e.OccurredAtUtc),

        CommentAddedEvent e => new RequestEvent(
            e.RequestId, e.ItemId, e.UserId, RequestEventType.CommentAdded,
            JsonSerializer.Serialize(new { e.CommentId }, PayloadOptions), e.OccurredAtUtc),

        _ => throw new NotSupportedException($"Событие {domainEvent.GetType().Name} не поддерживается."),
    };
}
