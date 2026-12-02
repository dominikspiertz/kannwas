import { describe, expect, it } from 'bun:test'
import { createTestCheckedResult } from './doctor.fixtures'
import { CheckState } from './doctor.types'
import { formatDoctorReport } from './format-doctor-report-service'

describe('format-doctor-report-service', () => {
  describe('formatDoctorReport', () => {
    it('shows a line per check, the fix under a failure and the totals last', () => {
      const checkedResults = [
        createTestCheckedResult({
          id: 'project',
          state: CheckState.Ok,
          summary: 'The config loads.',
        }),
        createTestCheckedResult({
          fix: 'Install opencode.\nPut it on PATH.',
          id: 'harnesses',
          state: CheckState.Failed,
          summary: 'opencode is missing.',
        }),
        createTestCheckedResult({
          id: 'store',
          state: CheckState.Skipped,
          summary: 'No store yet.',
        }),
      ]

      const report = formatDoctorReport(checkedResults)

      expect(report).toMatchInlineSnapshot(`
        "✓ project    The config loads.
        ✗ harnesses  opencode is missing.
                     Install opencode.
                     Put it on PATH.
        – store      No store yet.

        1 ok · 1 failed · 1 skipped"
      `)
    })

    it('marks a warning', () => {
      const checkedResults = [
        createTestCheckedResult({
          id: 'project',
          state: CheckState.Warning,
          summary: 'Not adopted.',
        }),
      ]

      const report = formatDoctorReport(checkedResults)

      expect(report).toMatchInlineSnapshot(`
        "⚠ project  Not adopted.

        1 warning"
      `)
    })
  })
})
