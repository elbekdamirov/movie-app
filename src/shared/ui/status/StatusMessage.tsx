import { useTranslation } from "react-i18next";
import { MovieLoading } from "../suspense/MovieLoading";

export const StatusMessage = ({ message, onRetry, loading = false }: {
  message: string;
  onRetry?: () => void;
  loading?: boolean;
}) => {
  const { t } = useTranslation();

  if (loading) return <MovieLoading label={message} inline />;

  return (
    <div className="status-message muted" role="status">
      <p>{message}</p>
      {onRetry && <button type="button" className="action action-secondary" onClick={onRetry}>{t("catalog.retry")}</button>}
    </div>
  );
};
