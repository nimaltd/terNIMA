//! ThreadX's threads (Eclipse ThreadX, once Azure RTOS): the kernel's ring of
//! every thread created, from `_tx_thread_created_ptr` through each one's
//! `tx_thread_created_next`. Each keeps what it is doing in its state. With
//! no thread to run, ThreadX runs none at all: an Idle task stands for that
//! time, as the other kernels' idle tasks do.

use super::debug::{Debug, Field};
use super::{Found, IDLE, Kernel, Layout as Any, Memory, Snapshot, State, Task};
use super::{never_used, text, unsigned};

pub(super) const STRUCTS: [&str; 2] = ["TX_THREAD", "TX_THREAD_STRUCT"];

/// What ThreadX fills the stacks with (TX_STACK_FILL), unless each has a fill of its own.
const FILL: u8 = 0xEF;
/// The most threads followed on the ring.
const THREADS_MAX: usize = 64;
/// The most bytes of a thread's name read.
const NAME_MAX: u64 = 32;
/// TX_MAX_PRIORITIES when its list is not found.
const PRIORITIES: u64 = 32;

/// Where ThreadX keeps its threads in a firmware.
#[derive(Debug)]
pub struct Layout {
    /// `_tx_thread_current_ptr`, and how many cores it has.
    current: (u64, u64),
    /// `_tx_thread_created_ptr`: the first thread created.
    created: u64,
    /// TX_MAX_PRIORITIES: the Idle task's priority, below every thread's.
    priorities: u64,
    /// `_tx_execution_idle_time_total` and its size, from the execution profile kit.
    idle_time: Option<(u64, u64)>,
    thread: Thread,
}

/// The parts of a TX_THREAD read.
#[derive(Debug)]
struct Thread {
    size: u64,
    /// A pointer to the name.
    name: Field,
    state: Field,
    priority: Field,
    next: Field,
    /// Its stack pointer, saved when it last left the CPU.
    sp: Field,
    stack_start: Field,
    stack_size: Field,
    /// The time it has run (TX_EXECUTION_PROFILE_ENABLE).
    runtime: Option<Field>,
    /// Its own fill (TX_ENABLE_RANDOM_NUMBER_STACK_FILLING).
    fill: Option<Field>,
}

pub(super) fn layout(debug: &Debug) -> Option<Found> {
    let thread = debug
        .structs
        .get("TX_THREAD")
        .or_else(|| debug.structs.get("TX_THREAD_STRUCT"))?;
    let &(current, current_size) = debug.data.get("_tx_thread_current_ptr")?;
    let &(created, _) = debug.data.get("_tx_thread_created_ptr")?;
    let field = |path: &str| thread.field(path);
    let layout = Layout {
        current: (current, (current_size / 4).max(1)),
        created,
        priorities: debug
            .data
            .get("_tx_thread_priority_list")
            .map_or(PRIORITIES, |&(_, size)| size / 4),
        idle_time: debug.data.get("_tx_execution_idle_time_total").copied(),
        thread: Thread {
            size: thread.size,
            name: field("tx_thread_name")?,
            state: field("tx_thread_state")?,
            priority: field("tx_thread_priority")?,
            next: field("tx_thread_created_next")?,
            sp: field("tx_thread_stack_ptr")?,
            stack_start: field("tx_thread_stack_start")?,
            stack_size: field("tx_thread_stack_size")?,
            runtime: field("tx_thread_execution_time_total"),
            fill: field("tx_thread_stack_fill_value"),
        },
    };
    let mut missing = Vec::new();
    if layout.thread.runtime.is_none() {
        missing.push(
            "TX_EXECUTION_PROFILE_ENABLE, with the execution profile kit, for each thread's share of the CPU"
                .to_string(),
        );
    }
    Some(Found {
        layout: Any::ThreadX(layout),
        missing,
    })
}

/// Where `_tx_thread_current_ptr` is, or the first core's, and its size.
pub(super) fn running_at(layout: &Layout) -> (u64, u64) {
    (layout.current.0, 4)
}

/// What a thread's `tx_thread_state` says it is doing, as tx_api.h numbers them.
fn state(value: u64) -> State {
    match value {
        0 | 14 => State::Ready, // TX_READY, TX_PRIORITY_CHANGE
        1 | 2 => State::Dead,   // TX_COMPLETED, TX_TERMINATED
        3 => State::Suspended,  // TX_SUSPENDED
        4 => State::Sleeping,   // TX_SLEEP
        _ => State::Blocked,    // a queue, a semaphore, event flags, memory, a mutex...
    }
}

pub(super) fn read(layout: &Layout, memory: &mut Memory) -> (Snapshot, Vec<Option<(u64, u64)>>) {
    let first = memory.word(layout.created).unwrap_or(0);
    if first == 0 {
        return (
            Snapshot::empty(Kernel::ThreadX, "No thread has been created yet."),
            Vec::new(),
        );
    }
    let (current, cores) = layout.current;
    let running: Vec<u64> = (0..cores)
        .filter_map(|core| memory.word(current + core * 4))
        .filter(|&thread| thread != 0)
        .collect();

    let thread = &layout.thread;
    // Each thread read once, whole: the next one's address is in it. The ring
    // ends back at the first.
    let mut threads: Vec<(u64, Vec<u8>)> = Vec::new();
    let mut at = first;
    while at != 0 && threads.len() < THREADS_MAX && !threads.iter().any(|&(seen, _)| seen == at) {
        let Some(bytes) = memory.bytes(at, thread.size) else {
            break;
        };
        let next = unsigned(&bytes, thread.next).unwrap_or(0);
        threads.push((at, bytes));
        at = next;
    }

    let mut tasks = Vec::new();
    let mut counters = Vec::new();
    for (address, bytes) in threads {
        let name = unsigned(&bytes, thread.name)
            .and_then(|pointer| memory.bytes(pointer, NAME_MAX))
            .map(|name| {
                text(
                    &name,
                    Field {
                        offset: 0,
                        size: NAME_MAX,
                    },
                )
            })
            .unwrap_or_default();
        let state = if running.contains(&address) {
            State::Running
        } else {
            state(unsigned(&bytes, thread.state).unwrap_or(0))
        };
        let start = unsigned(&bytes, thread.stack_start).unwrap_or(0);
        let size = unsigned(&bytes, thread.stack_size).unwrap_or(0);
        let (stack_used, stack_free) = if start != 0 && size > 0 {
            // The stack grows down from its top. Each thread's is as it last
            // left the CPU, the running one's too: its own is in the core.
            let used = unsigned(&bytes, thread.sp)
                .filter(|&sp| sp >= start && sp <= start + size)
                .map(|sp| start + size - sp);
            let fill = thread
                .fill
                .and_then(|field| unsigned(&bytes, field))
                .map_or(FILL, |fill| fill as u8);
            (used, never_used(memory, start, size, fill))
        } else {
            (None, None)
        };
        counters.push(
            thread
                .runtime
                .and_then(|field| unsigned(&bytes, field).map(|value| (value, field.size))),
        );
        tasks.push(Task {
            name,
            state,
            priority: unsigned(&bytes, thread.priority).unwrap_or(0) as i64,
            stack_size: (size > 0).then_some(size),
            stack_used,
            stack_free,
            cpu: None,
            address,
        });
    }

    // The time no thread ran: on the main stack, at no priority of its own.
    counters.push(layout.idle_time.and_then(|(address, size)| {
        let bytes = memory.bytes(address, size)?;
        unsigned(&bytes, Field { offset: 0, size }).map(|value| (value, size))
    }));
    tasks.push(Task {
        name: "Idle".to_string(),
        state: if (running.len() as u64) < cores {
            State::Running
        } else {
            State::Ready
        },
        priority: layout.priorities as i64,
        stack_size: None,
        stack_used: None,
        stack_free: None,
        cpu: None,
        address: IDLE,
    });

    let snapshot = Snapshot {
        kernel: Kernel::ThreadX,
        tasks,
        heap: None,
        problem: None,
    };
    (snapshot, counters)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A firmware's RAM, from 0x2000_0000.
    struct Ram(Vec<u8>);

    impl Ram {
        fn put(&mut self, address: u64, bytes: &[u8]) {
            let at = (address - 0x2000_0000) as usize;
            self.0[at..at + bytes.len()].copy_from_slice(bytes);
        }

        fn word(&mut self, address: u64, value: u32) {
            self.put(address, &value.to_le_bytes());
        }

        fn read(&self, address: u64, block: &mut [u8]) -> bool {
            let Some(at) = address.checked_sub(0x2000_0000) else {
                return false;
            };
            let at = at as usize;
            match self.0.get(at..at + block.len()) {
                Some(bytes) => {
                    block.copy_from_slice(bytes);
                    true
                }
                None => false,
            }
        }
    }

    fn field(offset: u64, size: u64) -> Field {
        Field { offset, size }
    }

    const CREATED: u64 = 0x2000_0000;
    const CURRENT: u64 = 0x2000_0004;
    const IDLE_TIME: u64 = 0x2000_0008;

    /// A TX_THREAD of 64 bytes: stack pointer 8, stack start 12, stack size
    /// 20, name 40, priority 44, state 48, created next 52, execution time 56.
    fn layout() -> Layout {
        Layout {
            current: (CURRENT, 1),
            created: CREATED,
            priorities: 32,
            idle_time: Some((IDLE_TIME, 8)),
            thread: Thread {
                size: 64,
                name: field(40, 4),
                state: field(48, 4),
                priority: field(44, 4),
                next: field(52, 4),
                sp: field(8, 4),
                stack_start: field(12, 4),
                stack_size: field(20, 4),
                runtime: Some(field(56, 8)),
                fill: None,
            },
        }
    }

    #[allow(clippy::too_many_arguments)]
    fn thread(
        ram: &mut Ram,
        at: u64,
        name: &str,
        state: u32,
        priority: u32,
        next: u32,
        stack: (u32, u32, u32),
        ran: u64,
    ) {
        let text = at + 0x600;
        ram.put(text, name.as_bytes());
        ram.word(at + 40, text as u32);
        ram.word(at + 44, priority);
        ram.word(at + 48, state);
        ram.word(at + 52, next);
        ram.word(at + 12, stack.0);
        ram.word(at + 20, stack.1);
        ram.word(at + 8, stack.2);
        ram.put(at + 56, &ran.to_le_bytes());
    }

    fn firmware() -> Ram {
        let mut ram = Ram(vec![0; 0x2000]);
        // A ring of three: main runs, blink sleeps, shell waits on a semaphore.
        ram.word(CREATED, 0x2000_0100);
        ram.word(CURRENT, 0x2000_0100);
        ram.put(IDLE_TIME, &9000u64.to_le_bytes());
        thread(
            &mut ram,
            0x2000_0100,
            "main",
            0,
            1,
            0x2000_0200,
            (0x2000_1400, 0x400, 0x2000_1700),
            100,
        );
        thread(
            &mut ram,
            0x2000_0200,
            "blink",
            4,
            10,
            0x2000_0300,
            (0x2000_1000, 0x400, 0x2000_1300),
            200,
        );
        thread(
            &mut ram,
            0x2000_0300,
            "shell",
            6,
            16,
            0x2000_0100,
            (0x2000_1800, 0x400, 0x2000_1B00),
            300,
        );
        // blink's stack has gone 0x100 deep at most.
        ram.0[0x1000..0x1300].fill(FILL);
        ram
    }

    fn read_threads(ram: &Ram) -> (Snapshot, Vec<Option<(u64, u64)>>) {
        let mut fetch = |address, block: &mut [u8]| ram.read(address, block);
        let mut memory = Memory {
            read: &mut fetch,
            left: 200,
            stacks: true,
        };
        read(&layout(), &mut memory)
    }

    #[test]
    fn threads_are_read_from_the_ring_with_an_idle_task() {
        let (snapshot, counters) = read_threads(&firmware());
        let summary: Vec<_> = snapshot
            .tasks
            .iter()
            .map(|task| (task.name.as_str(), task.state, task.priority))
            .collect();
        assert_eq!(
            summary,
            [
                ("main", State::Running, 1),
                ("blink", State::Sleeping, 10),
                ("shell", State::Blocked, 16),
                ("Idle", State::Ready, 32),
            ]
        );
        let blink = &snapshot.tasks[1];
        assert_eq!(blink.stack_size, Some(0x400));
        assert_eq!(blink.stack_used, Some(0x100));
        assert_eq!(blink.stack_free, Some(0x300));
        // Not filled: nothing to tell.
        assert_eq!(snapshot.tasks[0].stack_free, None);
        assert_eq!(snapshot.tasks[3].address, IDLE);
        assert_eq!(
            counters,
            [
                Some((100, 8)),
                Some((200, 8)),
                Some((300, 8)),
                Some((9000, 8))
            ]
        );
    }

    #[test]
    fn with_no_thread_running_the_idle_task_runs() {
        let mut ram = firmware();
        ram.word(CURRENT, 0);
        let (snapshot, _) = read_threads(&ram);
        let states: Vec<State> = snapshot.tasks.iter().map(|task| task.state).collect();
        assert_eq!(
            states,
            [
                State::Ready,
                State::Sleeping,
                State::Blocked,
                State::Running
            ]
        );
    }

    #[test]
    fn before_any_thread_is_created_there_are_none() {
        let mut ram = firmware();
        ram.word(CREATED, 0);
        let (snapshot, _) = read_threads(&ram);
        assert!(snapshot.tasks.is_empty());
        assert_eq!(
            snapshot.problem.as_deref(),
            Some("No thread has been created yet.")
        );
    }

    #[test]
    fn states_are_as_tx_api_numbers_them() {
        let states: Vec<State> = (0..=14).map(state).collect();
        assert_eq!(
            states,
            [
                State::Ready,
                State::Dead,
                State::Dead,
                State::Suspended,
                State::Sleeping,
                State::Blocked,
                State::Blocked,
                State::Blocked,
                State::Blocked,
                State::Blocked,
                State::Blocked,
                State::Blocked,
                State::Blocked,
                State::Blocked,
                State::Ready,
            ]
        );
    }
}
