using Procurement.Domain.Common;
using Procurement.Domain.Enums;
using Procurement.Domain.Events;

namespace Procurement.Domain.Entities;

public class PurchaseRequestItem : Entity
{
    public Guid RequestId { get; private set; }
    public string Name { get; private set; } = default!;
    public string? Code { get; private set; }
    public string? Url { get; private set; }
    public decimal Quantity { get; private set; }
    public string Unit { get; private set; } = default!;
    public ItemStatus Status { get; private set; }
    public string? Supplier { get; private set; }
    public string? SupplierOrderNo { get; private set; }
    public Guid? OrderedById { get; private set; }
    public DateTime? OrderedAtUtc { get; private set; }
    public DateOnly? ExpectedDeliveryDate { get; private set; }
    public DateTime? DeliveredAtUtc { get; private set; }
    public string? Note { get; private set; }

    private PurchaseRequestItem() { }

    internal static PurchaseRequestItem Create(string name, string? code, string? url, decimal quantity, string unit, string? note)
    {
        if (quantity <= 0)
            throw new DomainException("Количество должно быть больше нуля.", "item_invalid_quantity");

        return new PurchaseRequestItem
        {
            Name = name,
            Code = code,
            Url = url,
            Quantity = quantity,
            Unit = unit,
            Note = note,
            Status = ItemStatus.New,
        };
    }

    internal void AttachToRequest(Guid requestId) => RequestId = requestId;

    public void MarkOrdered(Guid userId, string supplier, string? supplierOrderNo, DateOnly? expectedDeliveryDate, DateTime atUtc)
    {
        if (Status is ItemStatus.Delivered)
            throw new DomainException("Позиция уже поставлена.", "item_already_delivered");

        if (Status is ItemStatus.Cancelled)
            throw new DomainException("Позиция отменена.", "item_cancelled");

        Status = ItemStatus.Ordered;
        Supplier = supplier;
        SupplierOrderNo = supplierOrderNo;
        OrderedById = userId;
        OrderedAtUtc = atUtc;
        ExpectedDeliveryDate = expectedDeliveryDate;
    }

    public void MarkDelivered(Guid userId, DateTime atUtc)
    {
        if (Status != ItemStatus.Ordered)
            throw new DomainException("Поставить можно только заказанную позицию.", "item_not_ordered");

        Status = ItemStatus.Delivered;
        DeliveredAtUtc = atUtc;
    }

    public void Cancel(Guid userId, string reason, DateTime atUtc)
    {
        if (Status is ItemStatus.Delivered)
            throw new DomainException("Поставленную позицию нельзя отменить.", "item_already_delivered");

        if (Status is ItemStatus.Cancelled)
            throw new DomainException("Позиция уже отменена.", "item_already_cancelled");

        Status = ItemStatus.Cancelled;
        Note = string.IsNullOrWhiteSpace(Note) ? reason : $"{Note}; отменена: {reason}";
    }

    internal void CancelInternal() => Status = ItemStatus.Cancelled;
}
