using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Procurement.Application.Abstractions;
using Procurement.Infrastructure.Persistence;

namespace Procurement.Infrastructure.Persistence;

public class RequestNumberGenerator(ProcurementDbContext db) : IRequestNumberGenerator
{
    public async Task<string> GenerateNextAsync(DateTime nowUtc, CancellationToken cancellationToken = default)
    {
        var year = nowUtc.Year;
        var connection = db.Database.GetDbConnection();

        if (connection.State != System.Data.ConnectionState.Open)
            await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.Transaction = db.Database.CurrentTransaction?.GetDbTransaction();
        command.CommandText = """
            INSERT INTO request_counters ("Year", "LastNumber") VALUES (@year, 1)
            ON CONFLICT ("Year") DO UPDATE SET "LastNumber" = request_counters."LastNumber" + 1
            RETURNING "LastNumber";
            """;

        var parameter = command.CreateParameter();
        parameter.ParameterName = "@year";
        parameter.Value = year;
        command.Parameters.Add(parameter);

        var result = await command.ExecuteScalarAsync(cancellationToken)
            ?? throw new InvalidOperationException("Не удалось сгенерировать номер заявки.");

        return $"ЗК-{year}-{Convert.ToInt64(result):D5}";
    }
}
