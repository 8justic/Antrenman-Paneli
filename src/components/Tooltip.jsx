import React, { useState, useRef, useCallback } from 'react';
import PropTypes from 'prop-types';
import './Tooltip.css';

/**
 * Tooltip component — Emil Kowalski's Design Engineering language.
 * 
 * Principles applied:
 * - Tooltips appear fast: `transition: transform 125ms var(--ease-out), opacity 125ms var(--ease-out)`
 * - `data-instant` skips animation on subsequent hovers — once one tooltip is open,
 *   adjacent ones open instantly with no animation
 * - Tooltips scale from their trigger: `transform-origin: var(--transform-origin)`
 * - Touch device hover gating: `@media (hover: hover) and (pointer: fine)`
 * - Keyboard accessible: focus-visible ring
 */
export default function Tooltip({
  children,
  content,
  delay = 500,
  placement = 'top',
}) {
  const [visible, setVisible] = useState(false);
  const [instant, setInstant] = useState(false);
  const [hoverTimer, setHoverTimer] = useState(null);
  const ref = useRef(null);

  const show = useCallback(() => {
    if (instant) {
      setVisible(true);
    } else {
      setHoverTimer(setTimeout(() => setVisible(true), delay));
    }
  }, [instant, delay]);

  const hide = useCallback(() => {
    clearTimeout(hoverTimer);
    setVisible(false);
    setInstant(false);
  }, [hoverTimer]);

  return (
    <span
      ref={ref}
      className="tooltip-wrapper"
      onMouseEnter={show}
      onMouseLeave={hide}
      onPointerMove={() => setInstant(true)}
      aria-describedby={visible ? 'tooltip-content' : undefined}
    >
      {children}
      {visible && (
        <div
          ref={ref}
          id="tooltip-content"
          role="tooltip"
          className={`tooltip tooltip-${placement}`}
          data-instant={instant}
        >
          {content}
        </div>
      )}
    </span>
  );
}

Tooltip.propTypes = {
  children: PropTypes.node.isRequired,
  content: PropTypes.node.isRequired,
  delay: PropTypes.number,
  placement: PropTypes.oneOf(['top', 'bottom', 'left', 'right']),
};

Tooltip.defaultProps = {
  delay: 500,
  placement: 'top',
};