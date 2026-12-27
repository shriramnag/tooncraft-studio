/**
 * 100% Offline Layer Parenting helper.
 * Attach a character layer to a moving vehicle/bus/tractor/animal so they travel together.
 */
export interface Transform2D {
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export interface ParentAttachment {
  childId: string;
  parentId: string;
  offsetX: number;
  offsetY: number;
  offsetRotation?: number;
}

export function createParentAttachment(
  childId: string,
  parentId: string,
  childTransform: Transform2D,
  parentTransform: Transform2D,
): ParentAttachment {
  return {
    childId,
    parentId,
    offsetX: childTransform.x - parentTransform.x,
    offsetY: childTransform.y - parentTransform.y,
    offsetRotation: childTransform.rotation - parentTransform.rotation,
  };
}

export function resolveParentedTransform(
  parentTransform: Transform2D,
  attachment: ParentAttachment,
  childScale = 1,
): Transform2D {
  const rad = (parentTransform.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rx = attachment.offsetX * cos - attachment.offsetY * sin;
  const ry = attachment.offsetX * sin + attachment.offsetY * cos;

  return {
    x: parentTransform.x + rx * parentTransform.scale,
    y: parentTransform.y + ry * parentTransform.scale,
    scale: childScale,
    rotation: parentTransform.rotation + (attachment.offsetRotation ?? 0),
  };
}
