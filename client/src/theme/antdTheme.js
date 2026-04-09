/**
 * Ant Design v5 Theme Configuration
 * ───────────────────────────────────
 * Derives all antd token overrides from our design tokens.
 * Used by ConfigProvider in App/main.jsx.
 * Backward-compatible: preserves the same visual appearance, just centralised.
 */
import { colors, radius, typography } from './tokens';

const antdTheme = {
  token: {
    // Colors
    colorPrimary:         colors.accent,
    colorBgContainer:     colors.card,
    colorBgLayout:        colors.bg,
    colorBorder:          colors.border,
    colorBorderSecondary: colors.borderLight,
    colorText:            colors.text,
    colorTextSecondary:   colors.textSecondary,
    colorSuccess:         colors.success,
    colorWarning:         colors.warning,
    colorError:           colors.danger,

    // Typography
    fontFamily:           typography.fontFamily.body,
    fontSize:             typography.size.base,

    // Shape
    borderRadius:         radius.md,
    controlHeight:        36,
  },
  components: {
    Button: {
      borderRadius: radius.sm,
      fontWeight:   typography.weight.medium,
      controlHeight: 36,
    },
    Card: {
      borderRadiusLG: radius.md,
      paddingLG: 20,
    },
    Table: {
      borderRadiusLG: radius.md,
      headerBg: colors.bg,
    },
    Input: {
      borderRadius: radius.sm,
      controlHeight: 36,
    },
    Select: {
      borderRadius: radius.sm,
      controlHeight: 36,
    },
    Modal: {
      borderRadiusLG: radius.lg,
    },
    Tabs: {
      cardBorderRadius: 8,
    },
    Tag: {
      borderRadiusSM: radius.xl,
    },
  },
};

export default antdTheme;
