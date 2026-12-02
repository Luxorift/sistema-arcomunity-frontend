import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { crearBaseDePrueba, como, errorDe, filas } from './db'
import { VERSION_AVISO } from '../../src/privacidad'

let db: Awaited<ReturnType<typeof crearBaseDePrueba>>
const propietario = '01000000-0000-4000-8000-000000000001'
const demo = '01000000-0000-4000-8000-000000000002'
const estado = async () => (await filas<{ aviso: { version: string; aceptado_en: string | null } }>(db, 'select public.mi_consentimiento() as aviso'))[0].aviso
const decidir = (aceptar: boolean) => db.query('select public.decidir_consentimiento($1,$2)', [VERSION_AVISO, aceptar])
beforeAll(async () => {
  db = await crearBaseDePrueba()
  for (const [id, compartida] of [[propietario, false], [demo, true]] as const) {
    await db.query('insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data) values($1,$2,$3,$4)',
      [id, id + '@test.invalid', JSON.stringify({ demo: compartida }), JSON.stringify({ acepto_datos: 'true' })])
  }
})
afterAll(async () => { await db.close() })
describe('consentimiento informado', () => {
  it('conserva el legado sin aceptar por anticipado el aviso actual', async () => {
    await como(db, { tipo: 'usuario', id: propietario })
    expect(await estado()).toEqual({ version: VERSION_AVISO, aceptado_en: null })
    expect(await errorDe(db, "select public.decidir_consentimiento('anterior',true)")).toContain('aviso vigente')
  })
  it('registra, conserva la fecha al reintentar y admite retirar y volver a aceptar', async () => {
    await como(db, { tipo: 'usuario', id: propietario })
    await decidir(true)
    const inicial = await estado()
    expect(inicial.aceptado_en).toBeTruthy()
    await decidir(true)
    expect(await estado()).toEqual(inicial)
    await decidir(false)
    expect((await estado()).aceptado_en).toBeNull()
    await decidir(true)
    await como(db, { tipo: 'postgres' })
    const rows = await filas(db, 'select retirado_en from public.consentimientos_datos where perfil_id=$1 order by id', [propietario])
    expect(rows).toHaveLength(2)
    expect(rows[0].retirado_en).toBeTruthy()
  })
  it('registra la versión del alta junto con el perfil y exige otra decisión si cambia el aviso', async () => {
    await como(db, { tipo: 'postgres' })
    const junta = '02000000-0000-4000-8000-000000000001'
    const unidad = '03000000-0000-4000-8000-000000000001'
    const nuevo = '04000000-0000-4000-8000-000000000001'
    await db.query("insert into public.juntas(id,nombre,cuota_mensual,dia_vencimiento,es_simulado) values($1,'Prueba',150,28,true)", [junta])
    await db.query("insert into public.juntas_invitacion(junta_id,codigo) values($1,'AVISO2026')", [junta])
    await db.query("insert into public.unidades(id,junta_id,codigo,es_simulado) values($1,$2,'Casa 1',true)", [unidad,junta])
    const meta = { nombre_completo: 'Propietario simulado', codigo_invitacion: 'AVISO2026', unidad_id: unidad, acepto_datos: 'true', consentimiento_version: VERSION_AVISO }
    await db.query('insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)', [nuevo,'nuevo@test.invalid',JSON.stringify(meta)])
    await como(db, { tipo: 'usuario', id: nuevo })
    expect((await estado()).aceptado_en).toBeTruthy()
    await como(db, { tipo: 'postgres' })
    await db.exec('begin')
    try {
      await db.exec("create or replace function public.version_aviso_datos() returns text language sql immutable as $$ select 'siguiente'::text $$")
      await como(db, { tipo: 'usuario', id: nuevo })
      expect(await estado()).toEqual({ version: 'siguiente', aceptado_en: null })
    } finally { await db.exec('rollback') }
  })
  it('aísla cada sesión de una cuenta compartida', async () => {
    await como(db, { tipo: 'usuario', id: demo })
    for (const session_id of ['visita-1', 'visita-2']) {
      await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ sub: demo, role: 'authenticated', session_id })])
      expect((await estado()).aceptado_en).toBeNull()
      await decidir(true)
      expect((await estado()).aceptado_en).toBeTruthy()
    }
  })
  it('rechaza escrituras directas y reserva la decisión a una cuenta autenticada', async () => {
    await como(db, { tipo: 'usuario', id: propietario })
    expect(await errorDe(db, 'select * from public.consentimientos_datos')).toContain('permission denied')
    expect(await errorDe(db, 'delete from public.consentimientos_datos where false')).toContain('permission denied')
    await como(db, { tipo: 'anon' })
    expect(await errorDe(db, "select public.decidir_consentimiento('2026-12-02',true)")).toContain('permission denied')
  })
})
