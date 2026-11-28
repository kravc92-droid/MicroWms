using Procurement.Domain.Common;
using Procurement.Domain.Enums;
using Procurement.Domain.Events;

namespace Procurement.Domain.Entities;

public class PurchaseRequest : Entity
{
    private readonly List<PurchaseRequestItem> _items = [];
    private readonly List<Comment> _comments = [];
    private readonly List<Attachment> _attachments = [];

    public string Number { get; private set; } = default!;
    public string Title { get; private set; } = default!;
    public RequestStatus Status { get; private set; }
    public RequestPriority Priority { get; private set; }
    public DateOnly RequiredByDate { get; private set; }
    public Guid DepartmentId { get; private set; }
    public Guid CreatedById { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }
    public Guid? AssignedBuyerId { get; private set; }
    public Guid? ApprovedById { get; private set; }
    public DateTime? ApprovedAtUtc { get; private set; }
    public string? CancellationReason { get; private set; }

    public IReadOnlyCollection<PurchaseRequestItem> Items => _items;
    public IReadOnlyCollection<Comment> Comments => _comments;
    public IReadOnlyCollection<Attachment> Attachments => _attachments;

    private PurchaseRequest() { }

    public static PurchaseRequest Create(
        string number,
        string title,
        RequestPriority priority,
        DateOnly requiredByDate,
        Guid departmentId,
        Guid createdById,
        DateTime createdAtUtc,
        IReadOnlyCollection<(string Name, string? Code, string? Url, decimal Quantity, string Unit, string? Note)> items)
    {
        if (items.Count == 0)
            throw new DomainException("Заявка должна содержать хотя бы одну позицию.", "request_empty");

        var request = new PurchaseRequest
        {
            Number = number,
            Title = title,
            Status = RequestStatus.Draft,
            Priority = priority,
            RequiredByDate = requiredByDate,
            DepartmentId = departmentId,
            CreatedById = createdById,
            CreatedAtUtc = createdAtUtc,
        };

        foreach (var item in items)
            request._items.Add(PurchaseRequestItem.Create(item.Name, item.Code, item.Url, item.Quantity, item.Unit, item.Note));

        request.Raise(new RequestCreatedEvent(createdById, createdAtUtc, request.Id, request.Number));
        return request;
    }

    public void UpdateDetails(
        string title,
        RequestPriority priority,
        DateOnly requiredByDate,
        Guid userId,
        DateTime atUtc,
        IReadOnlyCollection<(string Name, string? Code, string? Url, decimal Quantity, string Unit, string? Note)>? items = null)
    {
        EnsureEditable();
        Title = title;
        Priority = priority;
        RequiredByDate = requiredByDate;

        if (items is not null)
        {
            _items.Clear();
            foreach (var item in items)
                _items.Add(PurchaseRequestItem.Create(item.Name, item.Code, item.Url, item.Quantity, item.Unit, item.Note));
        }

        Raise(new RequestUpdatedEvent(userId, atUtc, Id));
    }

    public void Submit(Guid userId, DateTime atUtc, bool approvalRequired)
    {
        if (Status != RequestStatus.Draft)
            throw new DomainException("Отправить можно только черновик.", "request_not_draft");

        if (_items.All(i => i.Status == ItemStatus.Cancelled))
            throw new DomainException("Нельзя отправить заявку без активных позиций.", "request_no_active_items");

        if (approvalRequired)
        {
            Status = RequestStatus.OnApproval;
            Raise(new RequestSubmittedEvent(userId, atUtc, Id, Number));
        }
        else
        {
            Approve(userId, atUtc, auto: true);
        }
    }

    public void Approve(Guid userId, DateTime atUtc, bool auto = false)
    {
        if (Status != RequestStatus.OnApproval && !auto)
            throw new DomainException("Согласовать можно только заявку на согласовании.", "request_not_on_approval");

        Status = RequestStatus.Approved;
        ApprovedById = userId;
        ApprovedAtUtc = atUtc;
        Raise(new RequestApprovedEvent(userId, atUtc, Id, Number, auto));
    }

    public void Reject(Guid userId, DateTime atUtc, string reason)
    {
        if (Status != RequestStatus.OnApproval)
            throw new DomainException("Отклонить можно только заявку на согласовании.", "request_not_on_approval");

        Status = RequestStatus.Cancelled;
        CancellationReason = reason;
        Raise(new RequestRejectedEvent(userId, atUtc, Id, Number, reason));
    }

    public void TakeInWork(Guid buyerId, DateTime atUtc)
    {
        if (Status is RequestStatus.Draft or RequestStatus.OnApproval or RequestStatus.Cancelled)
            throw new DomainException("Взять в работу можно только согласованную заявку.", "request_not_approved");

        AssignedBuyerId = buyerId;
        Raise(new RequestTakenInWorkEvent(buyerId, atUtc, Id, Number));
    }

    public void Cancel(Guid userId, DateTime atUtc, string reason)
    {
        if (Status is RequestStatus.Draft or RequestStatus.Cancelled or RequestStatus.Delivered)
            throw new DomainException("Эту заявку нельзя отменить.", "request_not_cancellable");

        Status = RequestStatus.Cancelled;
        CancellationReason = reason;

        foreach (var item in _items.Where(i => i.Status is not (ItemStatus.Delivered or ItemStatus.Cancelled)))
            item.CancelInternal();

        Raise(new RequestCancelledEvent(userId, atUtc, Id, Number, reason));
    }

    public void MarkItemOrdered(
        Guid itemId,
        Guid userId,
        string supplier,
        string? supplierOrderNo,
        DateOnly? expectedDeliveryDate,
        DateTime atUtc)
    {
        var item = GetActiveItem(itemId);
        item.MarkOrdered(userId, supplier, supplierOrderNo, expectedDeliveryDate, atUtc);
        Raise(new ItemOrderedEvent(userId, atUtc, Id, item.Id, item.Name, supplier, supplierOrderNo));
        RecalculateStatus();
    }

    public void MarkItemDelivered(Guid itemId, Guid userId, DateTime atUtc)
    {
        var item = GetActiveItem(itemId);
        item.MarkDelivered(userId, atUtc);
        Raise(new ItemDeliveredEvent(userId, atUtc, Id, item.Id, item.Name));
        RecalculateStatus();
    }

    public void CancelItem(Guid itemId, Guid userId, string reason, DateTime atUtc)
    {
        var item = GetActiveItem(itemId);
        item.Cancel(userId, reason, atUtc);
        Raise(new ItemCancelledEvent(userId, atUtc, Id, item.Id, item.Name, reason));
        RecalculateStatus();
    }

    public void RecalculateStatus()
    {
        if (Status is RequestStatus.Draft or RequestStatus.OnApproval or RequestStatus.Cancelled)
            return;

        var active = _items.Where(i => i.Status != ItemStatus.Cancelled).ToList();

        if (active.Count == 0)
            return;

        if (active.All(i => i.Status == ItemStatus.Delivered))
            Status = RequestStatus.Delivered;
        else if (active.Any(i => i.Status == ItemStatus.Delivered))
            Status = RequestStatus.PartiallyDelivered;
        else if (active.All(i => i.Status == ItemStatus.Ordered))
            Status = RequestStatus.Ordered;
        else if (active.Any(i => i.Status == ItemStatus.Ordered))
            Status = RequestStatus.PartiallyOrdered;
        else
            Status = RequestStatus.Approved;
    }

    public Comment AddComment(Guid authorId, string text, Guid? itemId, DateTime atUtc)
    {
        if (itemId is not null && _items.All(i => i.Id != itemId))
            throw new DomainException("Позиция не найдена в этой заявке.", "item_not_found");

        var comment = Comment.Create(Id, itemId, authorId, text, atUtc);
        _comments.Add(comment);
        Raise(new CommentAddedEvent(authorId, atUtc, Id, itemId, comment.Id));
        return comment;
    }

    public void EditComment(Guid commentId, Guid userId, string text, DateTime atUtc)
    {
        var comment = _comments.FirstOrDefault(c => c.Id == commentId)
            ?? throw new DomainException("Пометка не найдена.", "comment_not_found");

        comment.EditText(userId, text, atUtc);
    }

    public void AddAttachment(Attachment attachment) => _attachments.Add(attachment);

    public void MarkDeleted() => IsDeleted = true;

    private PurchaseRequestItem GetActiveItem(Guid itemId)
    {
        var item = _items.FirstOrDefault(i => i.Id == itemId)
            ?? throw new DomainException("Позиция не найдена в этой заявке.", "item_not_found");

        if (item.Status == ItemStatus.Cancelled)
            throw new DomainException("Позиция отменена.", "item_cancelled");

        return item;
    }

    private void EnsureEditable()
    {
        if (Status != RequestStatus.Draft)
            throw new DomainException("Редактировать можно только черновик.", "request_not_draft");
    }
}
