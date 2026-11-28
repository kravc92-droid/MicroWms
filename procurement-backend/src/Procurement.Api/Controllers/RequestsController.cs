using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Procurement.Api.Auth;
using Procurement.Application.Common;
using Procurement.Application.Dto;
using Procurement.Application.Requests;

namespace Procurement.Api.Controllers;

[ApiController]
[Route("api/requests")]
[Authorize]
public class RequestsController(
    CreateRequestCommand.Handler createHandler,
    UpdateRequestCommand.Handler updateHandler,
    SubmitRequestCommand.Handler submitHandler,
    CancelRequestCommand.Handler cancelHandler,
    TakeInWorkCommand.Handler takeInWorkHandler,
    ApproveRequestCommand.Handler approveHandler,
    RejectRequestCommand.Handler rejectHandler,
    ItemCommand.MarkOrderedHandler markOrderedHandler,
    ItemCommand.MarkDeliveredHandler markDeliveredHandler,
    ItemCommand.CancelHandler cancelItemHandler,
    AddCommentCommand.Handler addCommentHandler,
    EditCommentCommand.Handler editCommentHandler,
    GetMyRequestsQuery.Handler myRequestsHandler,
    GetQueueQuery.Handler queueHandler,
    GetRequestByIdQuery.Handler getByIdHandler,
    IValidator<CreateRequestCommand> createValidator,
    IValidator<UpdateRequestCommand> updateValidator,
    IValidator<AddCommentCommand> addCommentValidator,
    IValidator<CancelRequestCommand> cancelValidator) : ControllerBase
{
    [HttpGet("mine")]
    public async Task<ActionResult<PagedResult<RequestSummaryDto>>> Mine(
        [FromQuery] RequestFilter filter,
        CancellationToken cancellationToken)
        => await myRequestsHandler.Handle(new GetMyRequestsQuery(filter), cancellationToken);

    [HttpGet("queue")]
    [HasPermission(Permissions.RequestsViewAll)]
    public async Task<ActionResult<PagedResult<RequestSummaryDto>>> Queue(
        [FromQuery] RequestFilter filter,
        CancellationToken cancellationToken)
        => await queueHandler.Handle(new GetQueueQuery(filter), cancellationToken);

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<RequestDetailDto>> GetById(Guid id, CancellationToken cancellationToken)
        => await getByIdHandler.Handle(new GetRequestByIdQuery(id), cancellationToken);

    [HttpPost]
    [HasPermission(Permissions.RequestsCreate)]
    public async Task<ActionResult<RequestSummaryDto>> Create(
        CreateRequestCommand command,
        CancellationToken cancellationToken)
    {
        await createValidator.ValidateAndThrowAsync(command, cancellationToken);
        var result = await createHandler.Handle(command, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, UpdateRequestCommand command, CancellationToken cancellationToken)
    {
        await updateValidator.ValidateAndThrowAsync(command, cancellationToken);
        await updateHandler.Handle(command with { RequestId = id }, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/submit")]
    public async Task<IActionResult> Submit(Guid id, CancellationToken cancellationToken)
    {
        await submitHandler.Handle(new SubmitRequestCommand(id), cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/cancel")]
    public async Task<IActionResult> Cancel(Guid id, CancelRequestCommand command, CancellationToken cancellationToken)
    {
        await cancelValidator.ValidateAndThrowAsync(command, cancellationToken);
        await cancelHandler.Handle(command with { RequestId = id }, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/take")]
    [HasPermission(Permissions.PurchasingTake)]
    public async Task<IActionResult> TakeInWork(Guid id, CancellationToken cancellationToken)
    {
        await takeInWorkHandler.Handle(new TakeInWorkCommand(id), cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/approve")]
    [HasPermission(Permissions.ApprovalsDecide)]
    public async Task<IActionResult> Approve(Guid id, CancellationToken cancellationToken)
    {
        await approveHandler.Handle(new ApproveRequestCommand(id), cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/reject")]
    [HasPermission(Permissions.ApprovalsDecide)]
    public async Task<IActionResult> Reject(Guid id, RejectRequestCommand command, CancellationToken cancellationToken)
    {
        await rejectHandler.Handle(command with { RequestId = id }, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/items/{itemId:guid}/order")]
    [HasPermission(Permissions.PurchasingMarkOrdered)]
    public async Task<IActionResult> MarkOrdered(
        Guid id,
        Guid itemId,
        ItemCommand command,
        CancellationToken cancellationToken)
    {
        await markOrderedHandler.Handle(command with { RequestId = id, ItemId = itemId }, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/items/{itemId:guid}/deliver")]
    [HasPermission(Permissions.PurchasingMarkDelivered)]
    public async Task<IActionResult> MarkDelivered(Guid id, Guid itemId, CancellationToken cancellationToken)
    {
        await markDeliveredHandler.Handle(new ItemCommand(id, itemId, null, null, null, null), cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/items/{itemId:guid}/cancel")]
    [HasPermission(Permissions.PurchasingCancelItem)]
    public async Task<IActionResult> CancelItem(Guid id, Guid itemId, ItemCommand command, CancellationToken cancellationToken)
    {
        await cancelItemHandler.Handle(command with { RequestId = id, ItemId = itemId }, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/comments")]
    [HasPermission(Permissions.CommentsAdd)]
    public async Task<ActionResult<CommentDto>> AddComment(Guid id, AddCommentCommand command, CancellationToken cancellationToken)
    {
        await addCommentValidator.ValidateAndThrowAsync(command, cancellationToken);
        var comment = await addCommentHandler.Handle(command with { RequestId = id }, cancellationToken);
        return Ok(comment);
    }

    [HttpPut("{id:guid}/comments/{commentId:guid}")]
    public async Task<IActionResult> EditComment(Guid id, Guid commentId, EditCommentCommand command, CancellationToken cancellationToken)
    {
        await editCommentHandler.Handle(command with { RequestId = id, CommentId = commentId }, cancellationToken);
        return NoContent();
    }
}
