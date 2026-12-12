// Fixture: a theme reaching outside itself (app code, another theme) next to the allowed core import.
import x from '@/lib/data'
import y from '@/themes/other'
import z from '../other/sections'
import { pickText } from '@/core'
export default [x, y, z, pickText]
