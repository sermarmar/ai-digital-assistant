import { gsap } from 'gsap';
import { useEffect, useLayoutEffect, useState, type DependencyList, type RefObject } from 'react';

// GSAP en React: las animaciones van dentro de un gsap.context ligado a un elemento, y al
// desmontar (o al cambiar las dependencias) se deshacen, así no quedan estilos a medias.
// Con "reducir movimiento" activado en el sistema, cada animación recibe reduced y se la salta
// o la hace instantánea.

// Hay animaciones de elementos que no siempre existen (los momentos clave, por ejemplo): sin aviso
gsap.config({ nullTargetWarn: false });

export { gsap };

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useGsap(
  scope: RefObject<HTMLElement | null>,
  animate: (options: { reduced: boolean }) => void,
  deps: DependencyList,
): void {
  useLayoutEffect(() => {
    if (!scope.current) return;
    const reduced = prefersReducedMotion();
    const context = gsap.context(() => animate({ reduced }), scope);
    return () => context.revert();
    // Las dependencias las decide quien llama, como en useEffect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/** El ancho de un elemento, actualizado cuando cambia (para decidir cómo repartir los paneles). */
export function useElementWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    setWidth(element.getBoundingClientRect().width);
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}
