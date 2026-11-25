
function Button({
  children,
  variant = "primary",
  type = "button",
  onClick,
  disabled = false,
  className = "",
}) {
  const baseStyles =
    "button";

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${baseStyles} button-${variant} ${className}`}
    >
      {children}
    </button>
  );
}

export default Button;

