
function Input({
  label,
  type = "text",
  placeholder,
  name,
  value,
  onChange,
  required = false,
}) {
  return (
    <div className="input-group">
      <label htmlFor={name}>{label}</label>

      <input
        id={name}
        name={name}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        required={required}
        className="input-field"
      />
    </div>
  );
}

export default Input;