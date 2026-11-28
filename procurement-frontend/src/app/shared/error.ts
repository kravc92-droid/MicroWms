export interface ProblemDetails {
  detail?: string;
  title?: string;
  errors?: Record<string, string[]>;
}

export function extractError(err: unknown): string {
  const e = err as { status?: number; error?: ProblemDetails };
  const body = e?.error;
  if (body?.detail) return body.detail;
  if (body?.errors) {
    const first = Object.values(body.errors)[0];
    if (first && first[0]) return first[0];
  }
  if (e?.status === 401) return 'Сессия истекла. Войдите заново.';
  if (e?.status === 403) return 'Недостаточно прав для этого действия.';
  if (e?.status === 409) return 'Действие недоступно: заявку уже изменил кто-то другой, либо её статус не позволяет операцию.';
  if (e?.status === 404) return 'Объект не найден (возможно, удалён другим пользователем).';
  if (e?.status === 0) return 'Нет связи с сервером. Проверьте, что API запущен.';
  return body?.title ?? 'Не удалось выполнить операцию';
}
