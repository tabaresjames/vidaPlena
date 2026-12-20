import { useEffect } from 'react';

/** Título de la pestaña del navegador (y lo que anuncian los lectores de pantalla al cambiar de sección). */
export function usePageTitle(titulo: string) {
  useEffect(() => {
    document.title = `${titulo} · Vida Plena`;
  }, [titulo]);
}
