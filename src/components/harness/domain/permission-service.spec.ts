import { describe, expect, it } from 'bun:test'
import type { RequestPermissionRequest } from '@agentclientprotocol/sdk'
import { approvePermission, refusePermission } from './permission-service'

describe('permission-service', () => {
  describe('approvePermission', () => {
    const options: RequestPermissionRequest['options'] = [
      { kind: 'allow_always', name: 'Always', optionId: 'always' },
      { kind: 'allow_once', name: 'Allow', optionId: 'yes' },
      { kind: 'reject_once', name: 'Skip', optionId: 'no' },
    ]

    it.each([
      ['its exact name', 'mcp__jira__get_issue', 'mcp__jira__get_issue'],
      ['its server', 'mcp__jira', 'mcp__jira__get_issue'],
      ['a glob for every tool of its server', 'mcp__jira__*', 'mcp__jira__get_issue'],
      ['a glob for some tools of its server', 'mcp__hub__jira-*', 'mcp__hub__jira-get'],
      ['a glob in the middle of the tool', 'mcp__jira__get_*_by_id', 'mcp__jira__get_issue_by_id'],
      ['an exact name with glob characters', 'mcp__jira__get[1]', 'mcp__jira__get[1]'],
      ['an exact name with more underscores', 'mcp__foo__bar__get', 'mcp__foo__bar__get'],
    ])('approves this one request for a tool granted by %s', (_description, grant, toolName) => {
      const response = approvePermission({ options, toolName, tools: ['Read', grant] })
      expect(response).toEqual({ outcome: { optionId: 'yes', outcome: 'selected' } })
    })

    it.each([
      ['another tool of the server', 'mcp__jira__get_issue', 'mcp__jira__delete_issue'],
      ['a tool whose name only starts with a grant', 'mcp__jira__get', 'mcp__jira__get_issue'],
      ['a tool that continues a granted name', 'mcp__jira__get', 'mcp__jira__get__all'],
      ['a server whose name only starts with a grant', 'mcp__foo', 'mcp__foobar__get'],
      ['a server beside the one of a glob', 'mcp__foo__*', 'mcp__foobar__get'],
      ['a server that continues a granted one', 'mcp__foo', 'mcp__foo__bar__get'],
      ['a server that continues the one of a glob', 'mcp__foo__*', 'mcp__foo__bar__get'],
      ['a server that ends in an underscore', 'mcp__foo', 'mcp__foo___get'],
      ['a tool outside the glob', 'mcp__hub__jira-*', 'mcp__hub__gitlab-get'],
      ['a glob in the server', 'mcp__*__get', 'mcp__jira__get'],
      ['a glob for every server', 'mcp__*', 'mcp__jira__get'],
      ['a glob for every tool', '*', 'mcp__jira__get'],
      ['a granted built-in tool', 'Bash', 'Bash'],
      ['a built-in tool with a pattern', 'Bash(git:*)', 'Bash'],
      ['an MCP tool in the naming of opencode', 'jira_get_issue', 'jira_get_issue'],
    ])('does not approve %s', (_description, grant, toolName) => {
      const response = approvePermission({ options, toolName, tools: [grant] })
      expect(response).toBeUndefined()
    })

    it('does not approve a tool the harness does not name', () => {
      const response = approvePermission({ options, tools: ['mcp__jira'] })
      expect(response).toBeUndefined()
    })

    it('does not approve for good when that is the only approval on offer', () => {
      const response = approvePermission({
        options: [{ kind: 'allow_always', name: 'Always', optionId: 'always' }],
        toolName: 'mcp__jira__get_issue',
        tools: ['mcp__jira'],
      })

      expect(response).toBeUndefined()
    })
  })

  describe('refusePermission', () => {
    it('selects the option that refuses this request', () => {
      const response = refusePermission({
        options: [
          { kind: 'allow_once', name: 'Allow', optionId: 'yes' },
          { kind: 'reject_once', name: 'Skip', optionId: 'no' },
        ],
      })

      expect(response).toEqual({ outcome: { optionId: 'no', outcome: 'selected' } })
    })

    it('does not take the option that refuses for good', () => {
      const response = refusePermission({
        options: [{ kind: 'reject_always', name: 'Never', optionId: 'always' }],
      })

      expect(response).toEqual({ outcome: { outcome: 'cancelled' } })
    })

    it('cancels the request when nothing on offer refuses it', () => {
      const response = refusePermission({
        options: [{ kind: 'allow_once', name: 'Allow', optionId: 'yes' }],
      })

      expect(response).toEqual({ outcome: { outcome: 'cancelled' } })
    })
  })
})
