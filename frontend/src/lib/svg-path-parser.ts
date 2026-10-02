/**
 * SVG path 的 d 属性解析 / 序列化 / 编辑点提取。
 *
 * 用于 T25 曲线编辑：把 d 字符串解析成命令数组，提取可编辑的锚点和
 * 控制柄，用户拖动后更新坐标并重新序列化。
 *
 * 支持命令：M/m L/l H/h V/v C/c Q/q Z/z
 * 不支持：S/s T/t A/a（遇到会抛异常）
 */

/** 解析后的路径命令（绝对坐标） */
export type PathCommand =
  | { type: 'M'; x: number; y: number }
  | { type: 'L'; x: number; y: number }
  | { type: 'C'; c1x: number; c1y: number; c2x: number; c2y: number; x: number; y: number }
  | { type: 'Q'; cx: number; cy: number; x: number; y: number }
  | { type: 'Z' };

/** 可编辑的点（锚点或控制柄） */
export type EditPoint = {
  /** 唯一标识，格式 `${cmdIndex}-${role}` */
  id: string;
  /** 在命令数组中的下标 */
  cmdIndex: number;
  /** 点类型 */
  kind: 'anchor' | 'control';
  /** 绝对坐标 */
  x: number;
  y: number;
  /** 关联的锚点 id（仅控制柄有） */
  anchorId?: string;
};

/** 判断字符是否是 path 命令字母 */
function isCommandLetter(ch: string): boolean {
  return /[MmLlHhVvCcSsQqTtAaZz]/.test(ch);
}

/**
 * 解析 d 属性为命令数组。
 */
export function parsePath(d: string): PathCommand[] {
  if (!d || typeof d !== 'string') return [];

  const tokens = d.match(/[MmLlHhVvCcSsQqTtAaZz]|[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g);
  if (!tokens) return [];

  const commands: PathCommand[] = [];
  let cx = 0;
  let cy = 0;
  let startX = 0;
  let startY = 0;
  let i = 0;

  while (i < tokens.length) {
    const tok = tokens[i];
    if (!isCommandLetter(tok)) {
      i++;
      continue;
    }

    const upper = tok.toUpperCase();
    const isRelative = tok !== upper;
    i++;

    if (upper === 'M' || upper === 'L') {
      let first = true;
      while (i + 1 < tokens.length && !isCommandLetter(tokens[i])) {
        const x0 = parseFloat(tokens[i++]);
        const y0 = parseFloat(tokens[i++]);
        const x = isRelative ? cx + x0 : x0;
        const y = isRelative ? cy + y0 : y0;
        if (first && upper === 'M') {
          commands.push({ type: 'M', x, y });
          startX = x;
          startY = y;
          first = false;
        } else {
          commands.push({ type: 'L', x, y });
        }
        cx = x;
        cy = y;
      }
    } else if (upper === 'H') {
      while (i < tokens.length && !isCommandLetter(tokens[i])) {
        const x0 = parseFloat(tokens[i++]);
        const x = isRelative ? cx + x0 : x0;
        commands.push({ type: 'L', x, y: cy });
        cx = x;
      }
    } else if (upper === 'V') {
      while (i < tokens.length && !isCommandLetter(tokens[i])) {
        const y0 = parseFloat(tokens[i++]);
        const y = isRelative ? cy + y0 : y0;
        commands.push({ type: 'L', x: cx, y });
        cy = y;
      }
    } else if (upper === 'C') {
      while (i + 5 < tokens.length && !isCommandLetter(tokens[i])) {
        const c1x0 = parseFloat(tokens[i++]);
        const c1y0 = parseFloat(tokens[i++]);
        const c2x0 = parseFloat(tokens[i++]);
        const c2y0 = parseFloat(tokens[i++]);
        const x0 = parseFloat(tokens[i++]);
        const y0 = parseFloat(tokens[i++]);
        const c1x = isRelative ? cx + c1x0 : c1x0;
        const c1y = isRelative ? cy + c1y0 : c1y0;
        const c2x = isRelative ? cx + c2x0 : c2x0;
        const c2y = isRelative ? cy + c2y0 : c2y0;
        const x = isRelative ? cx + x0 : x0;
        const y = isRelative ? cy + y0 : y0;
        commands.push({ type: 'C', c1x, c1y, c2x, c2y, x, y });
        cx = x;
        cy = y;
      }
    } else if (upper === 'Q') {
      while (i + 3 < tokens.length && !isCommandLetter(tokens[i])) {
        const qx0 = parseFloat(tokens[i++]);
        const qy0 = parseFloat(tokens[i++]);
        const x0 = parseFloat(tokens[i++]);
        const y0 = parseFloat(tokens[i++]);
        const qx = isRelative ? cx + qx0 : qx0;
        const qy = isRelative ? cy + qy0 : qy0;
        const x = isRelative ? cx + x0 : x0;
        const y = isRelative ? cy + y0 : y0;
        commands.push({ type: 'Q', cx: qx, cy: qy, x, y });
        cx = x;
        cy = y;
      }
    } else if (upper === 'Z') {
      commands.push({ type: 'Z' });
      cx = startX;
      cy = startY;
    } else {
      throw new Error(`不支持的 path 命令：${tok}。仅支持 M/L/H/V/C/Q/Z。`);
    }
  }

  return commands;
}

/** 数字格式化：保留 2 位小数，去掉末尾多余的 0 */
function fmt(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const s = n.toFixed(2);
  return s.replace(/\.?0+$/, '') || '0';
}

/**
 * 把命令数组序列化回 d 属性字符串。
 */
export function serializePath(cmds: PathCommand[]): string {
  return cmds
    .map((cmd) => {
      switch (cmd.type) {
        case 'M':
          return `M${fmt(cmd.x)} ${fmt(cmd.y)}`;
        case 'L':
          return `L${fmt(cmd.x)} ${fmt(cmd.y)}`;
        case 'C':
          return `C${fmt(cmd.c1x)} ${fmt(cmd.c1y)} ${fmt(cmd.c2x)} ${fmt(cmd.c2y)} ${fmt(cmd.x)} ${fmt(cmd.y)}`;
        case 'Q':
          return `Q${fmt(cmd.cx)} ${fmt(cmd.cy)} ${fmt(cmd.x)} ${fmt(cmd.y)}`;
        case 'Z':
          return 'Z';
      }
    })
    .join(' ');
}

/**
 * 从命令数组提取所有可编辑的点。
 *
 * - M/L：1 个锚点
 * - C：1 个锚点（终点）+ 2 个控制柄（c1、c2）
 * - Q：1 个锚点（终点）+ 1 个控制柄（cx, cy）
 * - Z：无
 */
export function extractEditPoints(cmds: PathCommand[]): EditPoint[] {
  const points: EditPoint[] = [];
  let prevAnchorId: string | null = null;

  for (let i = 0; i < cmds.length; i++) {
    const cmd = cmds[i];
    switch (cmd.type) {
      case 'M':
      case 'L': {
        const anchorId = `${i}-anchor`;
        points.push({
          id: anchorId,
          cmdIndex: i,
          kind: 'anchor',
          x: cmd.x,
          y: cmd.y,
        });
        prevAnchorId = anchorId;
        break;
      }
      case 'C': {
        const anchorId = `${i}-anchor`;
        points.push({
          id: `${i}-c1`,
          cmdIndex: i,
          kind: 'control',
          x: cmd.c1x,
          y: cmd.c1y,
          anchorId: prevAnchorId ?? anchorId,
        });
        points.push({
          id: `${i}-c2`,
          cmdIndex: i,
          kind: 'control',
          x: cmd.c2x,
          y: cmd.c2y,
          anchorId,
        });
        points.push({
          id: anchorId,
          cmdIndex: i,
          kind: 'anchor',
          x: cmd.x,
          y: cmd.y,
        });
        prevAnchorId = anchorId;
        break;
      }
      case 'Q': {
        const anchorId = `${i}-anchor`;
        points.push({
          id: `${i}-q`,
          cmdIndex: i,
          kind: 'control',
          x: cmd.cx,
          y: cmd.cy,
          anchorId: prevAnchorId ?? anchorId,
        });
        points.push({
          id: anchorId,
          cmdIndex: i,
          kind: 'anchor',
          x: cmd.x,
          y: cmd.y,
        });
        prevAnchorId = anchorId;
        break;
      }
      case 'Z':
        break;
    }
  }

  return points;
}

/**
 * 更新指定点的坐标，返回新的命令数组（不修改原数组）。
 *
 * @param cmds 原命令数组
 * @param pointId 目标点的 id（格式 `${cmdIndex}-${role}`）
 * @param x 新 x 坐标
 * @param y 新 y 坐标
 * @returns 新的命令数组
 */
export function updateEditPoint(
  cmds: PathCommand[],
  pointId: string,
  x: number,
  y: number
): PathCommand[] {
  const dash = pointId.lastIndexOf('-');
  if (dash < 0) throw new Error(`无效的点 id：${pointId}`);

  const idxStr = pointId.slice(0, dash);
  const role = pointId.slice(dash + 1);
  const idx = parseInt(idxStr, 10);
  if (isNaN(idx) || idx < 0 || idx >= cmds.length) {
    throw new Error(`无效的命令下标：${idxStr}`);
  }

  const next = cmds.slice();
  const cmd = next[idx];

  switch (cmd.type) {
    case 'M':
    case 'L': {
      if (role !== 'anchor') throw new Error(`命令 ${cmd.type} 不支持角色 ${role}`);
      next[idx] = { ...cmd, x, y };
      break;
    }
    case 'C': {
      if (role === 'anchor') {
        next[idx] = { ...cmd, x, y };
      } else if (role === 'c1') {
        next[idx] = { ...cmd, c1x: x, c1y: y };
      } else if (role === 'c2') {
        next[idx] = { ...cmd, c2x: x, c2y: y };
      } else {
        throw new Error(`命令 C 不支持角色 ${role}`);
      }
      break;
    }
    case 'Q': {
      if (role === 'anchor') {
        next[idx] = { ...cmd, x, y };
      } else if (role === 'q') {
        next[idx] = { ...cmd, cx: x, cy: y };
      } else {
        throw new Error(`命令 Q 不支持角色 ${role}`);
      }
      break;
    }
    case 'Z':
      throw new Error('Z 命令没有可编辑的点');
  }

  return next;
}