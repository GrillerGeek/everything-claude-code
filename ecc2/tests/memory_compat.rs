//! Synthetic dependency compatibility checks; no ECC entry point or user configuration.
use anyhow::{Context, Result};

#[test]
fn crossterm_key_modifiers_preserve_dashboard_shortcuts() {
    use crossterm::event::{KeyCode, KeyEvent, KeyModifiers};
    let quit = KeyEvent::new(KeyCode::Char('c'), KeyModifiers::CONTROL);
    assert_eq!(
        (quit.modifiers, quit.code),
        (KeyModifiers::CONTROL, KeyCode::Char('c'))
    );
    let back_tab = KeyEvent::new(KeyCode::BackTab, KeyModifiers::SHIFT);
    assert_eq!(
        (back_tab.modifiers, back_tab.code),
        (KeyModifiers::SHIFT, KeyCode::BackTab)
    );
    assert!(!back_tab.modifiers.contains(KeyModifiers::CONTROL));
}

#[derive(Debug)]
struct ErrorContext(String);

impl std::fmt::Display for ErrorContext {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        self.0.fmt(f)
    }
}

#[test]
fn anyhow_context_remains_mutable_and_preserves_inner_error() {
    let mut error = Err::<(), _>(std::io::Error::new(
        std::io::ErrorKind::InvalidData,
        "synthetic",
    ))
    .context(ErrorContext("before".into()))
    .unwrap_err();
    error.downcast_mut::<ErrorContext>().unwrap().0 = "after".into();
    assert_eq!(error.to_string(), "after");
    assert_eq!(
        error.downcast_ref::<std::io::Error>().unwrap().kind(),
        std::io::ErrorKind::InvalidData
    );
}

#[tokio::test]
async fn tokio_schedules_owned_in_memory_io_and_timer() -> Result<()> {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    let (mut writer, mut reader) = tokio::io::duplex(32);
    let task = tokio::spawn(async move {
        writer.write_all(b"synthetic").await?;
        writer.shutdown().await
    });
    let mut bytes = Vec::new();
    tokio::time::timeout(
        std::time::Duration::from_secs(5),
        reader.read_to_end(&mut bytes),
    )
    .await??;
    task.await??;
    assert_eq!(bytes, b"synthetic");
    Ok(())
}

#[cfg(unix)]
#[tokio::test]
async fn tokio_async_fd_owns_valid_socket_until_deregistered() -> Result<()> {
    use std::io::{Read, Write};
    use std::os::unix::net::UnixStream;
    use tokio::io::unix::AsyncFd;
    let (socket, mut peer) = UnixStream::pair()?;
    socket.set_nonblocking(true)?;
    // SAFETY: AsyncFd exclusively owns this valid socket. It is never closed,
    // duplicated, or replaced while registered; into_inner deregisters first.
    let registered = unsafe { AsyncFd::register(socket)? };
    peer.write_all(b"ok")?;
    let mut bytes = [0; 2];
    let size = tokio::time::timeout(std::time::Duration::from_secs(5), async {
        loop {
            let mut guard = registered.readable().await?;
            match guard.try_io(|inner| inner.get_ref().read(&mut bytes)) {
                Ok(result) => break result,
                Err(_would_block) => continue,
            }
        }
    })
    .await??;
    assert_eq!(size, 2);
    assert_eq!(&bytes, b"ok");
    drop(registered.into_inner());
    Ok(())
}
