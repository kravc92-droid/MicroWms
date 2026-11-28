using Procurement.Domain.Common;
using Procurement.Domain.Entities;
using Procurement.Domain.Enums;
using Procurement.Domain.Events;
using Xunit;

namespace Procurement.Tests.Domain;

public static class TestFactory
{
    public static readonly Guid AuthorId = Guid.NewGuid();
    public static readonly Guid BuyerId = Guid.NewGuid();
    public static readonly DateTime Now = new(2026, 11, 28, 10, 0, 0, DateTimeKind.Utc);

    public static PurchaseRequest CreateRequest(int itemCount = 2, bool submit = true)
    {
        var items = Enumerable.Range(1, itemCount)
            .Select(i => ($"Позиция {i}", (string?)null, (string?)null, 10m, "шт", (string?)null))
            .ToList();

        var request = PurchaseRequest.Create(
            "ЗК-2026-00001",
            "Тестовая заявка",
            RequestPriority.Normal,
            new DateOnly(2026, 12, 31),
            Guid.NewGuid(),
            AuthorId,
            Now,
            items);

        if (submit)
            request.Submit(AuthorId, Now, approvalRequired: false);

        request.ClearDomainEvents();
        return request;
    }
}

public class ItemStatusTransitionTests
{
    [Fact]
    public void MarkOrdered_FromNew_SucceedsAndRaisesEvent()
    {
        var request = TestFactory.CreateRequest();
        var item = request.Items.First();

        request.MarkItemOrdered(item.Id, TestFactory.BuyerId, "Поставщик", "ORD-1", new DateOnly(2026, 12, 15), TestFactory.Now);

        Assert.Equal(ItemStatus.Ordered, item.Status);
        Assert.Equal("Поставщик", item.Supplier);
        Assert.Equal(TestFactory.BuyerId, item.OrderedById);
        Assert.Single(request.DomainEvents.OfType<ItemOrderedEvent>());
    }

    [Fact]
    public void MarkOrdered_FromDelivered_Throws()
    {
        var request = TestFactory.CreateRequest(itemCount: 1);
        var item = request.Items.First();
        request.MarkItemOrdered(item.Id, TestFactory.BuyerId, "Поставщик", null, null, TestFactory.Now);
        request.MarkItemDelivered(item.Id, TestFactory.BuyerId, TestFactory.Now);
        request.ClearDomainEvents();

        Assert.Throws<DomainException>(() =>
            request.MarkItemOrdered(item.Id, TestFactory.BuyerId, "Другой поставщик", null, null, TestFactory.Now));
    }

    [Fact]
    public void MarkDelivered_FromNew_Throws()
    {
        var request = TestFactory.CreateRequest(itemCount: 1);
        var item = request.Items.First();

        Assert.Throws<DomainException>(() =>
            request.MarkItemDelivered(item.Id, TestFactory.BuyerId, TestFactory.Now));
    }

    [Fact]
    public void Cancel_FromOrdered_Succeeds()
    {
        var request = TestFactory.CreateRequest(itemCount: 1);
        var item = request.Items.First();
        request.MarkItemOrdered(item.Id, TestFactory.BuyerId, "Поставщик", null, null, TestFactory.Now);

        request.CancelItem(item.Id, TestFactory.BuyerId, "Нет в наличии", TestFactory.Now);

        Assert.Equal(ItemStatus.Cancelled, item.Status);
    }

    [Fact]
    public void Cancel_FromDelivered_Throws()
    {
        var request = TestFactory.CreateRequest(itemCount: 1);
        var item = request.Items.First();
        request.MarkItemOrdered(item.Id, TestFactory.BuyerId, "Поставщик", null, null, TestFactory.Now);
        request.MarkItemDelivered(item.Id, TestFactory.BuyerId, TestFactory.Now);

        Assert.Throws<DomainException>(() =>
            request.CancelItem(item.Id, TestFactory.BuyerId, "Причина", TestFactory.Now));
    }

    [Fact]
    public void DoubleCancel_Throws()
    {
        var request = TestFactory.CreateRequest(itemCount: 1);
        var item = request.Items.First();
        request.CancelItem(item.Id, TestFactory.BuyerId, "Причина", TestFactory.Now);

        Assert.Throws<DomainException>(() =>
            request.CancelItem(item.Id, TestFactory.BuyerId, "Причина", TestFactory.Now));
    }
}

public class RequestStatusRecalculationTests
{
    [Fact]
    public void Submit_WithoutApproval_BecomesApproved()
    {
        var request = TestFactory.CreateRequest(submit: false);

        request.Submit(TestFactory.AuthorId, TestFactory.Now, approvalRequired: false);

        Assert.Equal(RequestStatus.Approved, request.Status);
        Assert.Equal(TestFactory.AuthorId, request.ApprovedById);
    }

    [Fact]
    public void Submit_WithApproval_BecomesOnApproval()
    {
        var request = TestFactory.CreateRequest(submit: false);

        request.Submit(TestFactory.AuthorId, TestFactory.Now, approvalRequired: true);

        Assert.Equal(RequestStatus.OnApproval, request.Status);
    }

    [Fact]
    public void PartialOrder_BecomesPartiallyOrdered()
    {
        var request = TestFactory.CreateRequest(itemCount: 2);
        request.MarkItemOrdered(request.Items.First().Id, TestFactory.BuyerId, "Поставщик", null, null, TestFactory.Now);

        Assert.Equal(RequestStatus.PartiallyOrdered, request.Status);
    }

    [Fact]
    public void AllOrdered_BecomesOrdered()
    {
        var request = TestFactory.CreateRequest(itemCount: 2);
        foreach (var item in request.Items)
            request.MarkItemOrdered(item.Id, TestFactory.BuyerId, "Поставщик", null, null, TestFactory.Now);

        Assert.Equal(RequestStatus.Ordered, request.Status);
    }

    [Fact]
    public void OneDeliveredOneOrdered_BecomesPartiallyDelivered()
    {
        var request = TestFactory.CreateRequest(itemCount: 2);
        var first = request.Items.First();
        request.MarkItemOrdered(first.Id, TestFactory.BuyerId, "Поставщик", null, null, TestFactory.Now);
        request.MarkItemDelivered(first.Id, TestFactory.BuyerId, TestFactory.Now);
        request.MarkItemOrdered(request.Items.Last().Id, TestFactory.BuyerId, "Поставщик", null, null, TestFactory.Now);

        Assert.Equal(RequestStatus.PartiallyDelivered, request.Status);
    }

    [Fact]
    public void AllDelivered_BecomesDelivered()
    {
        var request = TestFactory.CreateRequest(itemCount: 2);
        foreach (var item in request.Items)
        {
            request.MarkItemOrdered(item.Id, TestFactory.BuyerId, "Поставщик", null, null, TestFactory.Now);
            request.MarkItemDelivered(item.Id, TestFactory.BuyerId, TestFactory.Now);
        }

        Assert.Equal(RequestStatus.Delivered, request.Status);
    }

    [Fact]
    public void CancelOrderedItem_WhenOthersNew_BecomesApproved()
    {
        var request = TestFactory.CreateRequest(itemCount: 2);
        var first = request.Items.First();
        request.MarkItemOrdered(first.Id, TestFactory.BuyerId, "Поставщик", null, null, TestFactory.Now);
        request.CancelItem(first.Id, TestFactory.BuyerId, "Причина", TestFactory.Now);

        Assert.Equal(RequestStatus.Approved, request.Status);
    }

    [Fact]
    public void UpdateDetails_FromNonDraft_Throws()
    {
        var request = TestFactory.CreateRequest();

        Assert.Throws<DomainException>(() =>
            request.UpdateDetails("Новое название", RequestPriority.High, new DateOnly(2026, 12, 31), TestFactory.AuthorId, TestFactory.Now));
    }

    [Fact]
    public void TakeInWork_SetsBuyer()
    {
        var request = TestFactory.CreateRequest();

        request.TakeInWork(TestFactory.BuyerId, TestFactory.Now);

        Assert.Equal(TestFactory.BuyerId, request.AssignedBuyerId);
        Assert.Single(request.DomainEvents.OfType<RequestTakenInWorkEvent>());
    }

    [Fact]
    public void TakeInWork_FromDraft_Throws()
    {
        var request = TestFactory.CreateRequest(submit: false);

        Assert.Throws<DomainException>(() => request.TakeInWork(TestFactory.BuyerId, TestFactory.Now));
    }

    [Fact]
    public void CreateRequest_WithoutItems_Throws()
    {
        Assert.Throws<DomainException>(() => PurchaseRequest.Create(
            "ЗК-2026-00002",
            "Пустая заявка",
            RequestPriority.Normal,
            new DateOnly(2026, 12, 31),
            Guid.NewGuid(),
            TestFactory.AuthorId,
            TestFactory.Now,
            []));
    }
}

public class CommentTests
{
    [Fact]
    public void EditComment_ByOtherUser_Throws()
    {
        var request = TestFactory.CreateRequest();
        var comment = request.AddComment(TestFactory.AuthorId, "Текст", null, TestFactory.Now);

        Assert.Throws<DomainException>(() =>
            request.EditComment(comment.Id, TestFactory.BuyerId, "Другой текст", TestFactory.Now));
    }

    [Fact]
    public void AddComment_ForForeignItem_Throws()
    {
        var request = TestFactory.CreateRequest();

        Assert.Throws<DomainException>(() =>
            request.AddComment(TestFactory.AuthorId, "Текст", Guid.NewGuid(), TestFactory.Now));
    }

    [Fact]
    public void EditComment_ByAuthor_Succeeds()
    {
        var request = TestFactory.CreateRequest();
        var comment = request.AddComment(TestFactory.AuthorId, "Текст", null, TestFactory.Now);

        request.EditComment(comment.Id, TestFactory.AuthorId, "Изменённый текст", TestFactory.Now);

        Assert.Equal("Изменённый текст", comment.Text);
        Assert.NotNull(comment.EditedAtUtc);
    }
}
