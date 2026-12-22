import { expect, it } from 'vitest'
import { ECONOMIC_ACTIVITIES, ECONOMIC_ACTIVITIES_SOURCE } from '../constants/economicActivities'
import { economicActivityMatches, economicActivitySelection, formatEconomicActivity } from './economicActivity'

it('incluye el catálogo DIAN con códigos únicos de cuatro dígitos y conserva los ceros iniciales', () => {
  expect(ECONOMIC_ACTIVITIES.length).toBeGreaterThan(500)
  expect(new Set(ECONOMIC_ACTIVITIES.map(activity => activity.code)).size).toBe(ECONOMIC_ACTIVITIES.length)
  expect(ECONOMIC_ACTIVITIES.every(activity => /^\d{4}$/.test(activity.code) && activity.name.trim())).toBe(true)
  expect(ECONOMIC_ACTIVITIES.some(activity => /&[a-z]+;|\uFFFD/i.test(activity.name))).toBe(false)
  expect(economicActivitySelection('0111')?.code).toBe('0111')
  expect(economicActivitySelection('0081')?.name).toContain('sin actividad económica')
  expect(ECONOMIC_ACTIVITIES_SOURCE.url).toContain('normograma.dian.gov.co')
})

it('busca por código parcial, descripción o varias palabras sin exigir tildes', () => {
  const activity = economicActivitySelection('6201')!
  expect(activity.name).toContain('desarrollo de sistemas informáticos')
  for (const query of ['6201', '620', 'PROGRAMACION', 'sistemas informaticos', '6201 desarrollo'])
    expect(economicActivityMatches(activity, query)).toBe(true)
  expect(economicActivityMatches(activity, 'ganado bovino')).toBe(false)
})

it('resuelve el código leído del RUT o el formato ya guardado sin confundir otros números', () => {
  const activity = economicActivitySelection('6201')
  for (const value of ['6201 - Desarrollo de sistemas', '6201 — Desarrollo de sistemas', ' 6201 '])
    expect(economicActivitySelection(value)).toEqual(activity)
  expect(economicActivitySelection('62010')).toEqual({ code: '', name: '62010' })
})

it('conserva el texto anterior y permite limpiar la selección', () => {
  expect(economicActivitySelection('')).toBeNull()
  expect(economicActivitySelection('   ')).toBeNull()
  const legacy = economicActivitySelection('Actividad registrada anteriormente')!
  expect(formatEconomicActivity(legacy)).toBe('Actividad registrada anteriormente')
  expect(formatEconomicActivity(economicActivitySelection('6201')!)).toMatch(/^6201 - Actividades de desarrollo/)
})
