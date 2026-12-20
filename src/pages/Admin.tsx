import { useState } from 'react';
import { Filtros, Status, useAsync } from '../components/ui';
import { getEspecialidades, getUsuarios } from '../lib/db';
import Especialidades from './admin/Especialidades';
import Usuarios from './admin/Usuarios';

export default function Admin() {
  const users = useAsync(getUsuarios, []);
  const esp = useAsync(getEspecialidades, []);
  const [vista, setVista] = useState<'usuarios' | 'especialidades'>('usuarios');
  const cargando = users.loading || esp.loading;
  const error = users.error ?? esp.error;
  return (
    <>
      <Filtros
        etiquetaGrupo="Sección de administración"
        valor={vista}
        onChange={setVista}
        opciones={[
          { id: 'usuarios', texto: 'Usuarios y roles', n: users.data?.length },
          { id: 'especialidades', texto: 'Especialidades y tarifas', n: esp.data?.length },
        ]}
      />
      <Status loading={cargando} error={error} />
      {!cargando &&
        !error &&
        (vista === 'usuarios' ? (
          <Usuarios usuarios={users.data ?? []} especialidades={esp.data ?? []} onChange={users.reload} />
        ) : (
          <Especialidades especialidades={esp.data ?? []} usuarios={users.data ?? []} onChange={esp.reload} />
        ))}
    </>
  );
}
