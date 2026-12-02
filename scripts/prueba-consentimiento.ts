// Uso: node scripts/prueba-consentimiento.ts URL DIRECTORIO_DE_EVIDENCIA
// Solo cuentas de demostración; registra y retira la decisión de la sesión de prueba.
import { chromium } from 'playwright-core'
import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const [base, directorio] = process.argv.slice(2)
if (!base || !directorio) throw new Error('Indica URL y directorio de evidencia.')
const require = createRequire(import.meta.url)
await mkdir(directorio, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const resultados: Record<string, unknown>[] = []
try {
  for (const movil of [false, true]) {
    const dispositivo = movil ? 'celular' : 'escritorio'
    const ctx = await browser.newContext({ viewport: movil ? { width: 390, height: 844 } : { width: 1440, height: 960 } })
    try {
      const p = await ctx.newPage()
      await p.goto(base + '/privacidad')
      await p.getByRole('heading', { name: 'Privacidad y consentimiento' }).waitFor()
      await p.getByRole('link', { name: 'Volver al acceso' }).click()
      await p.getByLabel('Correo electrónico').fill(movil ? 'casa12@arcomunity.demo' : 'admin@arcomunity.demo')
      await p.getByLabel('Contraseña', { exact: true }).fill(process.env.ARCOMUNITY_DEMO_PASSWORD || 'Demo2026!')
      await p.getByRole('button', { name: 'Ingresar' }).click()
      const btn = p.getByRole('button', { name: 'Aceptar y continuar' })
      await btn.waitFor({ timeout: 30000 })
      assert.equal(await btn.isDisabled(), true)
      assert.equal(await p.getByRole('checkbox').isChecked(), false)
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      await p.screenshot({ path: join(directorio, dispositivo + '-aviso.png'), fullPage: true })
      await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
      const auditoria = await p.evaluate(async () => {
        const axe = (window as unknown as { axe: { run: (options: unknown) => Promise<{violations: {id: string; impact: string}[]}> } }).axe
        return (await axe.run({ runOnly: ['wcag2a','wcag2aa','wcag21a','wcag21aa'] })).violations.map(x => ({ id: x.id, impacto: x.impact }))
      })
      await p.getByRole('checkbox').check()
      await btn.scrollIntoViewIfNeeded()
      await p.screenshot({ path: join(directorio, dispositivo + '-decision.png') })
      await btn.click()
      const destino = movil ? '/mi-cuenta' : '/admin'
      await p.waitForURL(u => u.pathname === destino, { timeout: 30000 })
      await p.locator('#contenido h1').first().waitFor()
      await p.reload()
      await p.locator('#contenido h1').first().waitFor()
      await p.goto(base + '/privacidad')
      await p.getByText('Tu aceptación se registró el', { exact: false }).waitFor()
      await p.getByRole('button', { name: 'Retirar mi aceptación y salir' }).click()
      await p.waitForURL(u => u.pathname === '/login')
      resultados.push({ dispositivo, panel: destino, casillaInicial: false, decisionPersistente: true, retirada: true, desborde: false, accesibilidad: auditoria })
    } finally { await ctx.close() }
  }
} finally {
  await browser.close()
  await writeFile(join(directorio, 'verificacion.json'), JSON.stringify({ base, verificadoUTC: new Date().toISOString(), resultados }, null, 2))
}
console.log(JSON.stringify(resultados))
assert.equal(resultados.length, 2)
assert.ok(resultados.every(x => (x.accesibilidad as unknown[]).length === 0), 'Revisa los hallazgos de accesibilidad.')
