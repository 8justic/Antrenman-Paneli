/**
 * Evergreen-inspired Primitive Components
 * Composable layout primitives: Box, Flex, Grid, Stack, Pane
 * Similar to Evergreen's Pane, Box, Flex, Grid components
 */

import React, { forwardRef, type HTMLAttributes, type ForwardRefExoticComponent, type RefAttributes } from 'react';
import type { SpacingKey, FontSize, FontWeight, BorderRadius, Shadow, Transition } from './tokens';

// ============ TYPE DEFINITIONS ============

export interface BoxProps extends HTMLAttributes<HTMLDivElement> {
  /** Spacing - padding shorthand */
  p?: SpacingKey | SpacingKey[];
  /** Padding X axis */
  px?: SpacingKey;
  /** Padding Y axis */
  py?: SpacingKey;
  /** Padding Top */
  pt?: SpacingKey;
  /** Padding Right */
  pr?: SpacingKey;
  /** Padding Bottom */
  pb?: SpacingKey;
  /** Padding Left */
  pl?: SpacingKey;
  /** Margin shorthand */
  m?: SpacingKey | SpacingKey[];
  /** Margin X axis */
  mx?: SpacingKey;
  /** Margin Y axis */
  my?: SpacingKey;
  /** Margin Top */
  mt?: SpacingKey;
  /** Margin Right */
  mr?: SpacingKey;
  /** Margin Bottom */
  mb?: SpacingKey;
  /** Margin Left */
  ml?: SpacingKey;
  /** Background color token */
  bg?: string;
  /** Border radius */
  rounded?: BorderRadius | boolean;
  /** Box shadow */
  shadow?: Shadow;
  /** Border */
  border?: string;
  /** Border color */
  borderColor?: string;
  /** Width */
  w?: string | number;
  /** Height */
  h?: string | number;
  /** Min width */
  minW?: string | number;
  /** Max width */
  maxW?: string | number;
  /** Min height */
  minH?: string | number;
  /** Max height */
  maxH?: string | number;
  /** Display */
  display?: 'block' | 'inline' | 'inline-block' | 'flex' | 'grid' | 'none';
  /** Overflow */
  overflow?: 'visible' | 'hidden' | 'scroll' | 'auto';
  /** Position */
  position?: 'static' | 'relative' | 'absolute' | 'fixed' | 'sticky';
  /** Top */
  top?: string | number;
  /** Right */
  right?: string | number;
  /** Bottom */
  bottom?: string | number;
  /** Left */
  left?: string | number;
  /** Z-index */
  zIndex?: number;
  /** Cursor */
  cursor?: string;
  /** Opacity */
  opacity?: number;
  /** Transition */
  transition?: string;
  /** Transform */
  transform?: string;
  /** Pointer events */
  pointerEvents?: 'auto' | 'none';
  /** User select */
  userSelect?: 'auto' | 'none' | 'text' | 'contain' | 'all';
  /** asChild - render as different element */
  asChild?: boolean;
  /** as - render as different element type */
  as?: React.ElementType;
}

export interface FlexProps extends Omit<BoxProps, 'display'> {
  /** Flex direction */
  direction?: 'row' | 'row-reverse' | 'column' | 'column-reverse';
  /** Flex wrap */
  wrap?: 'nowrap' | 'wrap' | 'wrap-reverse';
  /** Justify content */
  justify?: 'flex-start' | 'flex-end' | 'center' | 'space-between' | 'space-around' | 'space-evenly';
  /** Align items */
  align?: 'flex-start' | 'flex-end' | 'center' | 'stretch' | 'baseline';
  /** Align content */
  alignContent?: 'flex-start' | 'flex-end' | 'center' | 'stretch' | 'space-between' | 'space-around';
  /** Gap */
  gap?: SpacingKey;
  /** Row gap */
  rowGap?: SpacingKey;
  /** Column gap */
  colGap?: SpacingKey;
  /** Flex grow */
  flex?: number | string;
  /** Flex shrink */
  flexShrink?: number;
  /** Flex basis */
  flexBasis?: string | number;
  /** Align self */
  alignSelf?: 'auto' | 'flex-start' | 'flex-end' | 'center' | 'stretch' | 'baseline';
}

export interface GridProps extends Omit<BoxProps, 'display'> {
  /** Grid template columns */
  templateColumns?: string;
  /** Grid template rows */
  templateRows?: string;
  /** Grid gap */
  gap?: SpacingKey;
  /** Column gap */
  colGap?: SpacingKey;
  /** Row gap */
  rowGap?: SpacingKey;
  /** Grid auto flow */
  autoFlow?: 'row' | 'column' | 'dense' | 'row dense' | 'column dense';
  /** Grid template areas */
  templateAreas?: string;
}

export interface StackProps extends Omit<FlexProps, 'direction' | 'justify' | 'align'> {
  /** Stack direction */
  direction?: 'vertical' | 'horizontal';
  /** Divider between items */
  divider?: React.ReactNode;
  /** Spacing between items */
  spacing?: SpacingKey;
}

export interface PaneProps extends BoxProps {
  /** Elevation level for shadow */
  elevation?: 0 | 1 | 2 | 3 | 4;
  /** Interactive hover state */
  interactive?: boolean;
  /** Border variant */
  borderVariant?: 'default' | 'strong' | 'none';
  /** Padding preset */
  padding?: 'none' | 'sm' | 'md' | 'lg' | 'xl';
}

// ============ UTILITY FUNCTIONS ============

function getSpacingValue(value: SpacingKey | SpacingKey[] | undefined): string {
  if (!value) return '0';
  if (Array.isArray(value)) {
    return value.map(v => `var(--space-${v})`).join(' ');
  }
  return `var(--space-${value})`;
}

function getSpacingArray(value: SpacingKey | SpacingKey[] | undefined, count: number): string[] {
  if (!value) return Array(count).fill('0');
  if (Array.isArray(value)) {
    return value.map(v => `var(--space-${v})`);
  }
  const val = `var(--space-${value})`;
  return Array(count).fill(val);
}

function buildBoxStyles(props: BoxProps): React.CSSProperties {
  const {
    p, px, py, pt, pr, pb, pl,
    m, mx, my, mt, mr, mb, ml,
    bg, rounded, shadow, border, borderColor,
    w, h, minW, maxW, minH, maxH,
    display, overflow, position, top, right, bottom, left,
    zIndex, cursor, opacity, transition, transform,
    pointerEvents, userSelect,
    ...rest
  } = props;

  const styles: React.CSSProperties = {};

  // Padding
  if (p !== undefined) styles.padding = getSpacingValue(p);
  if (px !== undefined) { styles.paddingLeft = getSpacingValue(px); styles.paddingRight = getSpacingValue(px); }
  if (py !== undefined) { styles.paddingTop = getSpacingValue(py); styles.paddingBottom = getSpacingValue(py); }
  if (pt !== undefined) styles.paddingTop = getSpacingValue(pt);
  if (pr !== undefined) styles.paddingRight = getSpacingValue(pr);
  if (pb !== undefined) styles.paddingBottom = getSpacingValue(pb);
  if (pl !== undefined) styles.paddingLeft = getSpacingValue(pl);

  // Margin
  if (m !== undefined) styles.margin = getSpacingValue(m);
  if (mx !== undefined) { styles.marginLeft = getSpacingValue(mx); styles.marginRight = getSpacingValue(mx); }
  if (my !== undefined) { styles.marginTop = getSpacingValue(my); styles.marginBottom = getSpacingValue(my); }
  if (mt !== undefined) styles.marginTop = getSpacingValue(mt);
  if (mr !== undefined) styles.marginRight = getSpacingValue(mr);
  if (mb !== undefined) styles.marginBottom = getSpacingValue(mb);
  if (ml !== undefined) styles.marginLeft = getSpacingValue(ml);

  // Background
  if (bg) styles.backgroundColor = bg;

  // Border radius
  if (rounded !== undefined) {
    if (rounded === true) styles.borderRadius = 'var(--radius-lg)';
    else if (rounded === false) styles.borderRadius = '0';
    else styles.borderRadius = `var(--radius-${rounded})`;
  }

  // Shadow
  if (shadow) styles.boxShadow = `var(--shadow-${shadow})`;

  // Border
  if (border) styles.border = border;
  if (borderColor) styles.borderColor = borderColor;

  // Dimensions
  if (w !== undefined) styles.width = typeof w === 'number' ? `${w}px` : w;
  if (h !== undefined) styles.height = typeof h === 'number' ? `${h}px` : h;
  if (minW !== undefined) styles.minWidth = typeof minW === 'number' ? `${minW}px` : minW;
  if (maxW !== undefined) styles.maxWidth = typeof maxW === 'number' ? `${maxW}px` : maxW;
  if (minH !== undefined) styles.minHeight = typeof minH === 'number' ? `${minH}px` : minH;
  if (maxH !== undefined) styles.maxHeight = typeof maxH === 'number' ? `${maxH}px` : maxH;

  // Display
  if (display) styles.display = display;
  if (overflow) styles.overflow = overflow;
  if (position) styles.position = position;
  if (top !== undefined) styles.top = typeof top === 'number' ? `${top}px` : top;
  if (right !== undefined) styles.right = typeof right === 'number' ? `${right}px` : right;
  if (bottom !== undefined) styles.bottom = typeof bottom === 'number' ? `${bottom}px` : bottom;
  if (left !== undefined) styles.left = typeof left === 'number' ? `${left}px` : left;
  if (zIndex !== undefined) styles.zIndex = zIndex;
  if (cursor) styles.cursor = cursor;
  if (opacity !== undefined) styles.opacity = opacity;
  if (transition) styles.transition = transition;
  if (transform) styles.transform = transform;
  if (pointerEvents) styles.pointerEvents = pointerEvents;
  if (userSelect) styles.userSelect = userSelect;

  return styles;
}

// ============ BOX COMPONENT ============

export const Box = forwardRef<HTMLDivElement, BoxProps>(
  ({ as: Component = 'div', asChild, children, className = '', style, ...props }, ref) => {
    const styles = buildBoxStyles(props);
    const Comp = asChild ? (() => children) : Component;
    
    return (
      <Comp
        ref={ref}
        className={className}
        style={{ ...styles, ...style }}
        {...Object.fromEntries(Object.entries(props).filter(([key]) => !['p', 'px', 'py', 'pt', 'pr', 'pb', 'pl', 'm', 'mx', 'my', 'mt', 'mr', 'mb', 'ml', 'bg', 'rounded', 'shadow', 'border', 'borderColor', 'w', 'h', 'minW', 'maxW', 'minH', 'maxH', 'display', 'overflow', 'position', 'top', 'right', 'bottom', 'left', 'zIndex', 'cursor', 'opacity', 'transition', 'transform', 'pointerEvents', 'userSelect', 'asChild', 'as'].includes(key)))}
      >
        {children}
      </Comp>
    );
  }
);

Box.displayName = 'Box';

// ============ FLEX COMPONENT ============

export const Flex = forwardRef<HTMLDivElement, FlexProps>(
  ({ 
    direction = 'row', 
    wrap = 'nowrap', 
    justify = 'flex-start', 
    align = 'stretch', 
    alignContent = 'stretch',
    gap, 
    rowGap, 
    colGap, 
    flex, 
    flexShrink, 
    flexBasis, 
    alignSelf,
    className = '', 
    style, 
    ...props 
  }, ref) => {
    const styles: React.CSSProperties = {
      display: 'flex',
      flexDirection: direction,
      flexWrap: wrap,
      justifyContent: justify,
      alignItems: align,
      alignContent: alignContent,
    };

    if (gap !== undefined) styles.gap = `var(--space-${gap})`;
    if (rowGap !== undefined) styles.rowGap = `var(--space-${rowGap})`;
    if (colGap !== undefined) styles.columnGap = `var(--space-${colGap})`;
    if (flex !== undefined) styles.flex = flex;
    if (flexShrink !== undefined) styles.flexShrink = flexShrink;
    if (flexBasis !== undefined) styles.flexBasis = typeof flexBasis === 'number' ? `${flexBasis}px` : flexBasis;
    if (alignSelf !== undefined) styles.alignSelf = alignSelf;

    return (
      <Box
        ref={ref}
        className={className}
        style={{ ...styles, ...style }}
        {...props}
      />
    );
  }
);

Flex.displayName = 'Flex';

// ============ GRID COMPONENT ============

export const Grid = forwardRef<HTMLDivElement, GridProps>(
  ({ 
    templateColumns, 
    templateRows, 
    gap, 
    colGap, 
    rowGap, 
    autoFlow, 
    templateAreas,
    className = '', 
    style, 
    ...props 
  }, ref) => {
    const styles: React.CSSProperties = {
      display: 'grid',
    };

    if (templateColumns) styles.gridTemplateColumns = templateColumns;
    if (templateRows) styles.gridTemplateRows = templateRows;
    if (gap !== undefined) styles.gap = `var(--space-${gap})`;
    if (colGap !== undefined) styles.columnGap = `var(--space-${colGap})`;
    if (rowGap !== undefined) styles.rowGap = `var(--space-${rowGap})`;
    if (autoFlow) styles.gridAutoFlow = autoFlow;
    if (templateAreas) styles.gridTemplateAreas = templateAreas;

    return (
      <Box
        ref={ref}
        className={className}
        style={{ ...styles, ...style }}
        {...props}
      />
    );
  }
);

Grid.displayName = 'Grid';

// ============ STACK COMPONENT ============

export const Stack = forwardRef<HTMLDivElement, StackProps>(
  ({ 
    direction = 'vertical', 
    spacing = 4, 
    divider, 
    className = '', 
    style, 
    children, 
    ...props 
  }, ref) => {
    const childArray = React.Children.toArray(children).filter(Boolean);
    const itemsWithDividers = divider 
      ? childArray.flatMap((child, index) => [
          child,
          index < childArray.length - 1 ? <Box key={`divider-${index}`} sx={{ flexShrink: 0 }}>{divider}</Box> : null
        ]).filter(Boolean)
      : childArray;

    return (
      <Flex
        ref={ref}
        direction={direction === 'horizontal' ? 'row' : 'column'}
        gap={spacing}
        className={className}
        style={style}
        {...props}
      >
        {itemsWithDividers}
      </Flex>
    );
  }
);

Stack.displayName = 'Stack';

// ============ PANE COMPONENT ============

export const Pane = forwardRef<HTMLDivElement, PaneProps>(
  ({ 
    elevation = 0, 
    interactive = false, 
    borderVariant = 'default', 
    padding = 'md', 
    className = '', 
    style, 
    ...props 
  }, ref) => {
    const shadowMap = {
      0: 'none',
      1: 'sm',
      2: 'md',
      3: 'lg',
      4: 'xl',
    };

    const paddingMap = {
      none: '0',
      sm: 'var(--space-3)',
      md: 'var(--space-5)',
      lg: 'var(--space-6)',
      xl: 'var(--space-8)',
    };

    const borderStyles = {
      default: '1px solid var(--border-light)',
      strong: '2px solid var(--border-medium)',
      none: 'none',
    };

    const styles: React.CSSProperties = {
      backgroundColor: 'var(--bg-card)',
      borderRadius: 'var(--radius-xl)',
      boxShadow: shadowMap[elevation] !== 'none' ? `var(--shadow-${shadowMap[elevation]})` : 'none',
      border: borderStyles[borderVariant],
      padding: paddingMap[padding],
      transition: 'box-shadow 160ms cubic-bezier(0.4, 0, 0.2, 1), transform 160ms cubic-bezier(0.4, 0, 0.2, 1), border-color 160ms cubic-bezier(0.4, 0, 0.2, 1)',
    };

    if (interactive) {
      styles.cursor = 'pointer';
      // Hover/focus states handled via CSS pseudo-classes in actual implementation
    }

    return (
      <Box
        ref={ref}
        className={className}
        style={{ ...styles, ...style }}
        {...props}
      />
    );
  }
);

Pane.displayName = 'Pane';

// ============ HSTACK / VSTACK SHORTHANDS ============

export const HStack = forwardRef<HTMLDivElement, StackProps>(
  ({ direction = 'horizontal', ...props }, ref) => (
    <Stack ref={ref} direction={direction} {...props} />
  )
);

HStack.displayName = 'HStack';

export const VStack = forwardRef<HTMLDivElement, StackProps>(
  ({ direction = 'vertical', ...props }, ref) => (
    <Stack ref={ref} direction={direction} {...props} />
  )
);

VStack.displayName = 'VStack';

// ============ EXPORTS ============
export type { BoxProps, FlexProps, GridProps, StackProps, PaneProps };

// Named exports for convenience
export const primitives = {
  Box,
  Flex,
  Grid,
  Stack,
  HStack,
  VStack,
  Pane,
};