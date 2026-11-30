import React from 'react';
import PropTypes from 'prop-types';

/**
 * Basit, düz görünümlü buton.
 * Stiller `src/App.css` içindeki `.btn` ve varyant sınıflarından gelir.
 */
export default function Button({
  children,
  onClick,
  variant = 'primary',
  disabled = false,
  className = '',
}) {
  return (
    <button
      className={`btn btn-${variant} ${className}`}
      onClick={onClick}
      disabled={disabled}
      aria-disabled={disabled || undefined}
      type="button"
    >
      {children}
    </button>
  );
}

Button.propTypes = {
  children: PropTypes.node.isRequired,
  onClick: PropTypes.func,
  variant: PropTypes.oneOf(['primary', 'secondary', 'destructive', 'ghost']),
  disabled: PropTypes.bool,
  className: PropTypes.string,
};

Button.defaultProps = {
  onClick: undefined,
  variant: 'primary',
  disabled: false,
  className: '',
};