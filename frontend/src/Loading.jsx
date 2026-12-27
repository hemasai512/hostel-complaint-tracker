function LoadingIndicator({ message, className = "" }) {
  return (
    <div className={`loading-indicator ${className}`.trim()} role="status" aria-live="polite">
      <span className="loading-spinner" aria-hidden="true"></span>
      <span>{message}</span>
    </div>
  );
}

export default LoadingIndicator;
