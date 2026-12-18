import { describe, expect, it } from 'vitest'
import type { AgentEvent } from './agent-activity'
import {
  backgroundAfter,
  backgroundWork,
  NO_BACKGROUND_TASKS,
  stillInBackground,
  type BackgroundTasks,
} from './background-work'

function event(record: Record<string, unknown>): AgentEvent {
  return { name: String(record.hook_event_name), record }
}

const listed = [
  { id: 'a1', type: 'subagent', status: 'running', description: 'Review the diff' },
  { id: 'a2', type: 'subagent', status: 'pending', description: 'Search the code' },
  { id: 'a3', type: 'subagent', status: 'completed', description: 'Done already' },
  { id: 'b1', type: 'shell', status: 'running', description: 'npm test', command: 'npm test' },
  { id: 'w1', type: 'workflow', status: 'running', description: 'Release' },
  { id: 'd1', type: 'dream', status: 'running', description: 'Housekeeping' },
  { id: 'c1', type: 'constructor', status: 'running', description: 'Not a kind' },
  'not a task',
]

/** The state after each event in turn, the first at time 1000 and each a second later. */
function after(...records: Record<string, unknown>[]): BackgroundTasks {
  return records.reduce<BackgroundTasks>(
    (state, record, index) => backgroundAfter(state, event(record), 1000 * (index + 1)),
    NO_BACKGROUND_TASKS,
  )
}

const stop = (tasks: unknown[] = listed) => ({ hook_event_name: 'Stop', background_tasks: tasks })

describe('background work', () => {
  it('takes the running tasks a finished turn lists, by kind', () => {
    const work = backgroundWork(after(stop()))
    expect(work).toMatchObject({ agents: 2, commands: 1, other: 1 })
    expect(work.items.map(({ id, kind, description }) => ({ id, kind, description }))).toEqual([
      { id: 'a1', kind: 'agent', description: 'Review the diff' },
      { id: 'a2', kind: 'agent', description: 'Search the code' },
      { id: 'w1', kind: 'other', description: 'Release' },
    ])
  })

  it('replaces the list at each finished turn, and keeps it at a turn that lists nothing', () => {
    const state = after(stop())
    expect(backgroundAfter(state, event({ hook_event_name: 'Stop' }), 5000)).toBe(state)
    expect(backgroundWork(backgroundAfter(state, event(stop([])), 5000))).toEqual(backgroundWork(NO_BACKGROUND_TASKS))
  })

  it('takes a helper agent off once it stops, by id, never below none', () => {
    const subagentStop = (agentId: string) => ({ hook_event_name: 'SubagentStop', agent_id: agentId })
    expect(backgroundWork(after(stop(), subagentStop('a1'))).agents).toBe(1)
    const state = after(stop(), subagentStop('a1'), subagentStop('a1'), subagentStop('other'), subagentStop('a2'))
    expect(backgroundWork(state).agents).toBe(0)
    expect(backgroundAfter(state, event(subagentStop('a2')), 9000)).toBe(state)
  })

  it('names a helper and dates its start from when the agent asked for it', () => {
    const state = after(
      { hook_event_name: 'UserPromptSubmit' },
      {
        hook_event_name: 'PreToolUse',
        tool_name: 'Agent',
        description: 'Build the host',
        agent_name: 'host',
        background: true,
      },
      { hook_event_name: 'SubagentStart', agent_id: 'a2', agent_type: 'Explore' },
      stop([
        { id: 't1', type: 'teammate', status: 'running', description: 'Build the host' },
        { id: 'a2', type: 'subagent', status: 'running', description: 'Search' },
        { id: 'w1', type: 'workflow', status: 'running', description: 'Release' },
      ]),
    )
    expect(backgroundWork(state).items).toEqual([
      { id: 't1', kind: 'agent', name: 'host', description: 'Build the host', startedAt: 2000, idle: false },
      { id: 'a2', kind: 'agent', description: 'Search', startedAt: 3000, idle: false },
      { id: 'w1', kind: 'other', description: 'Release', startedAt: 4000, idle: false },
    ])
    // A later list keeps when each started.
    const later = backgroundAfter(state, event(stop([{ id: 'w1', type: 'workflow', description: 'Release' }])), 9000)
    expect(backgroundWork(later).items[0]?.startedAt).toBe(4000)
  })

  it('knows a named helper by its name when the launch does not say it runs in the background', () => {
    const launch = {
      hook_event_name: 'PreToolUse',
      tool_name: 'Agent',
      description: 'Build the host',
      agent_name: 'host',
    }
    const teammate = { id: 't1', type: 'teammate', status: 'running', description: 'Build the host' }
    const idle = after(launch, stop([teammate]), { hook_event_name: 'TeammateIdle', teammate_name: 'host' })
    expect(backgroundWork(idle)).toMatchObject({ agents: 0, items: [{ name: 'host', idle: true }] })
  })

  it('lists a watch without counting it', () => {
    const watch = { id: 'm1', type: 'monitor', status: 'running', description: 'live updates for artifact https://x' }
    const tail = { id: 'm2', type: 'monitor', status: 'running', description: 'Build log' }
    const work = backgroundWork(after(stop([watch, tail])))
    expect(work).toMatchObject({
      other: 1,
      items: [
        { id: 'm1', idle: true },
        { id: 'm2', idle: false },
      ],
    })
    expect(stillInBackground(false, event(stop([watch])))).toBe(false)
  })

  it('shows an idle helper as idle and does not count it, until it works again', () => {
    const launch = {
      hook_event_name: 'PreToolUse',
      tool_name: 'Agent',
      description: 'Build the host',
      agent_name: 'host',
      background: true,
    }
    const teammate = { id: 't1', type: 'teammate', status: 'running', description: 'Build the host' }
    const idle = after(launch, stop([teammate]), { hook_event_name: 'TeammateIdle', teammate_name: 'host' })
    expect(backgroundWork(idle)).toMatchObject({ agents: 0, items: [{ name: 'host', idle: true }] })
    // Idle before a turn lists it.
    const idleFirst = after(launch, { hook_event_name: 'TeammateIdle', teammate_name: 'host' }, stop([teammate]))
    expect(backgroundWork(idleFirst).items[0]?.idle).toBe(true)

    const working = backgroundAfter(
      idle,
      event({ hook_event_name: 'PreToolUse', tool_name: 'Bash', agent_id: 'host@sesh-team' }),
      9000,
    )
    expect(backgroundWork(working)).toMatchObject({ agents: 1, items: [{ name: 'host', idle: false }] })
  })

  it('takes a team member off when it stops, by its name', () => {
    const state = after(
      { hook_event_name: 'PreToolUse', tool_name: 'Agent', description: 'Build', agent_name: 'host', background: true },
      stop([{ id: 't9', type: 'teammate', status: 'running', description: 'Build' }]),
      { hook_event_name: 'SubagentStop', agent_id: 'host@team' },
    )
    expect(backgroundWork(state).items).toEqual([])
  })

  it('dates a launch and a start by when the hook ran, when it says', () => {
    const state = after(
      {
        hook_event_name: 'PreToolUse',
        tool_name: 'Agent',
        description: 'Build',
        agent_name: 'host',
        background: true,
        at: 100,
      },
      { hook_event_name: 'SubagentStart', agent_id: 'a1', at: 200 },
      stop([
        { id: 't1', type: 'teammate', status: 'running', description: 'Build' },
        { id: 'a1', type: 'subagent', status: 'running', description: 'Search' },
      ]),
    )
    expect(backgroundWork(state).items.map((item) => item.startedAt)).toEqual([100_000, 200_000])
  })

  it('does not take a helper with no name, asked for in the foreground, as a launch', () => {
    const state = after(
      { hook_event_name: 'PreToolUse', tool_name: 'Agent', description: 'Search' },
      stop([{ id: 'a1', type: 'subagent', status: 'running', description: 'Search' }]),
    )
    expect(backgroundWork(state).items[0]).toMatchObject({ startedAt: 2000 })
    expect(backgroundWork(state).items[0]?.name).toBeUndefined()
  })

  it('is emptied by a new conversation and its end, not by compacting', () => {
    const state = after(stop())
    expect(backgroundAfter(state, event({ hook_event_name: 'SessionStart', source: 'compact' }), 5000)).toBe(state)
    for (const source of ['startup', 'resume', 'clear']) {
      expect(backgroundAfter(state, event({ hook_event_name: 'SessionStart', source }), 5000)).toBe(NO_BACKGROUND_TASKS)
    }
    expect(backgroundAfter(state, event({ hook_event_name: 'SessionEnd' }), 5000)).toBe(NO_BACKGROUND_TASKS)
    expect(backgroundAfter(state, event({ hook_event_name: 'UserPromptSubmit' }), 5000)).toBe(state)
  })

  it('counts no more commands than shells still run', () => {
    const shell = { id: 'b2', type: 'shell', status: 'running', description: 'sleep', command: 'sleep 600' }
    const state = after(stop([...listed, shell]))
    expect(backgroundWork(state, 1).commands).toBe(1)
    expect(backgroundWork(state, 5).commands).toBe(2)
    expect(backgroundWork(state).commands).toBe(2)
  })

  it('counts code the agent left running, a shell with no command, whatever shells run, and lists it', () => {
    const code = { id: 'r1', type: 'shell', status: 'running', description: 'Poll the build' }
    const blank = { id: 'r2', type: 'shell', status: 'running', description: 'Watch the queue', command: '' }
    const shell = { id: 'b1', type: 'shell', status: 'running', description: 'npm test', command: 'npm test' }
    const state = after(stop([code, blank, shell]))
    expect(backgroundWork(state, 0)).toMatchObject({ agents: 0, commands: 0, other: 2 })
    expect(backgroundWork(state, 1)).toMatchObject({ commands: 1, other: 2 })
    expect(backgroundWork(state).items.map(({ id, kind, description }) => ({ id, kind, description }))).toEqual([
      { id: 'r1', kind: 'other', description: 'Poll the build' },
      { id: 'r2', kind: 'other', description: 'Watch the queue' },
    ])
    expect(stillInBackground(false, event(stop([code])))).toBe(true)
  })
})
