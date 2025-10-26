import React, { useState, useEffect, useRef } from 'react';
const { ipcRenderer } = window.require('electron');

function getUserFromURL() {
  const params = new URLSearchParams(window.location.search);
  return params.get('user') === 'userA' ? 'User A' : 'User B';
}

function App() {
  const user = getUserFromURL();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messageEndRef = useRef(null);

  const simulateEncryption = (text) => btoa(text).split('').reverse().join('');
  const simulateDecryption = (cipher) => atob(cipher.split('').reverse().join(''));

  const sendMessage = () => {
    if (input.trim()) {
      const encrypted = simulateEncryption(input);
      const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      if (user === 'User A') {
        ipcRenderer.send('message-from-a', encrypted);
      } else {
        ipcRenderer.send('message-from-b', encrypted);
      }

      setMessages(prev => [
        ...prev,
        {
          from: user,
          text: input,
          encrypted,
          type: 'outgoing',
          timestamp,
          status: 'sent'
        }
      ]);
      setInput('');
    }
  };

  useEffect(() => {
    const listener = (_, encryptedMsg) => {
      const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const msgIndex = messages.length;

      setMessages(prev => [
        ...prev,
        {
          from: otherUser(user),
          text: encryptedMsg,
          type: 'incoming',
          encrypted: true,
          timestamp
        }
      ]);

      setTimeout(() => {
        setMessages(prev => {
          const updated = [...prev];
          updated[msgIndex] = {
            ...updated[msgIndex],
            text: simulateDecryption(encryptedMsg),
            encrypted: false
          };
          return updated;
        });
      }, 1200);

      setMessages(prev =>
        prev.map(msg =>
          msg.from === user && msg.status === 'sent'
            ? { ...msg, status: 'delivered' }
            : msg
        )
      );
    };

    if (user === 'User A') {
      ipcRenderer.on('message-to-a', listener);
    } else {
      ipcRenderer.on('message-to-b', listener);
    }

    return () => {
      ipcRenderer.removeAllListeners('message-to-a');
      ipcRenderer.removeAllListeners('message-to-b');
    };
  }, [messages, user]);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    const typingHandler = () => {
      setIsTyping(true);
      clearTimeout(typingHandler.timeout);
      typingHandler.timeout = setTimeout(() => setIsTyping(false), 1000);
    };

    if (user === 'User A') {
      ipcRenderer.on('user-b-typing', typingHandler);
    } else {
      ipcRenderer.on('user-a-typing', typingHandler);
    }

    return () => {
      ipcRenderer.removeAllListeners('user-a-typing');
      ipcRenderer.removeAllListeners('user-b-typing');
    };
  }, [user]);

  const handleTyping = (e) => {
    setInput(e.target.value);
    if (user === 'User A') {
      ipcRenderer.send('user-a-typing');
    } else {
      ipcRenderer.send('user-b-typing');
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerContent}>
          <div style={styles.userAvatar}>
            {user.charAt(5)}
          </div>
          <div style={styles.userInfo}>
            <div style={styles.userName}>{user}</div>
            <div style={styles.userStatus}>
              <span style={styles.onlineIndicator}></span>
              Online
            </div>
          </div>
        </div>
      </div>

      {/* Chat Area */}
      <div style={styles.chatBox}>
        {messages.map((msg, i) => (
          <div
            key={i}
            style={{
              ...styles.messageContainer,
              alignItems: msg.from === user ? 'flex-end' : 'flex-start',
            }}
          >
            <div
              style={{
                ...styles.message,
                ...(msg.from === user ? styles.outgoingMessage : styles.incomingMessage),
                ...(msg.encrypted === true ? styles.encryptedMessage : {}),
              }}
            >
              <div style={styles.messageText}>
                {msg.encrypted === true ? (
                  <span style={styles.encryptedText}>
                    <span style={styles.lockIcon}>🔒</span>
                    {msg.text}
                  </span>
                ) : (
                  msg.text
                )}
              </div>
              <div style={styles.messageMeta}>
                <span style={styles.timestamp}>{msg.timestamp}</span>
                {msg.type === 'outgoing' && (
                  <span style={{
                    ...styles.statusIcon,
                    color: msg.status === 'delivered' ? '#00d4aa' : '#a0a0a0'
                  }}>
                    {msg.status === 'delivered' ? '✓✓' : '✓'}
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
        
        {/* Typing Indicator */}
        {isTyping && (
          <div style={styles.typingContainer}>
            <div style={styles.typingBubble}>
              <div style={styles.typingDots}>
                <span style={styles.dot}></span>
                <span style={styles.dot}></span>
                <span style={styles.dot}></span>
              </div>
            </div>
            <div style={styles.typingText}>
              {otherUser(user)} is typing...
            </div>
          </div>
        )}
        <div ref={messageEndRef} />
      </div>

      {/* Input Area */}
      <div style={styles.inputArea}>
        <div style={styles.inputContainer}>
          <input
            style={styles.input}
            value={input}
            onChange={handleTyping}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
          />
          <button 
            style={{
              ...styles.sendButton,
              ...(input.trim() ? styles.sendButtonActive : {})
            }} 
            onClick={sendMessage}
            disabled={!input.trim()}
          >
            <span style={styles.sendIcon}>→</span>
          </button>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: '#ffffff',
  },
  
  header: {
    background: 'rgba(0, 0, 0, 0.2)',
    backdropFilter: 'blur(20px)',
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
    padding: '16px 20px',
  },
  
  headerContent: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  
  userAvatar: {
    width: '40px',
    height: '40px',
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #ff6b6b, #ee5a24)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '18px',
    fontWeight: 'bold',
    color: 'white',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.2)',
  },
  
  userInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  
  userName: {
    fontSize: '16px',
    fontWeight: '600',
    color: '#ffffff',
  },
  
  userStatus: {
    fontSize: '12px',
    color: '#a0a0a0',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  
  onlineIndicator: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    background: '#00d4aa',
    boxShadow: '0 0 6px #00d4aa',
  },
  
  chatBox: {
    flex: 1,
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    overflowY: 'auto',
    background: 'rgba(255, 255, 255, 0.05)',
  },
  
  messageContainer: {
    display: 'flex',
    flexDirection: 'column',
    maxWidth: '80%',
  },
  
  message: {
    padding: '12px 16px',
    borderRadius: '18px',
    fontSize: '14px',
    lineHeight: '1.4',
    boxShadow: '0 2px 12px rgba(0, 0, 0, 0.1)',
    backdropFilter: 'blur(10px)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    transition: 'all 0.3s ease',
    animation: 'messageSlide 0.3s ease-out',
  },
  
  outgoingMessage: {
    background: 'linear-gradient(135deg, #667eea, #764ba2)',
    color: '#ffffff',
    borderBottomRightRadius: '6px',
  },
  
  incomingMessage: {
    background: 'rgba(255, 255, 255, 0.95)',
    color: '#2d3748',
    borderBottomLeftRadius: '6px',
  },
  
  encryptedMessage: {
    background: 'linear-gradient(135deg, #ff6b6b, #ee5a24)',
    animation: 'pulse 1.5s ease-in-out infinite',
  },
  
  messageText: {
    wordBreak: 'break-word',
  },
  
  encryptedText: {
    fontFamily: 'monospace',
    fontSize: '13px',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  
  lockIcon: {
    fontSize: '12px',
  },
  
  messageMeta: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: '4px',
    fontSize: '11px',
    opacity: 0.7,
  },
  
  timestamp: {
    fontStyle: 'italic',
  },
  
  statusIcon: {
    fontSize: '12px',
    fontWeight: 'bold',
  },
  
  typingContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 0',
  },
  
  typingBubble: {
    background: 'rgba(255, 255, 255, 0.9)',
    borderRadius: '18px',
    padding: '8px 12px',
    borderBottomLeftRadius: '6px',
  },
  
  typingDots: {
    display: 'flex',
    gap: '3px',
  },
  
  dot: {
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    background: '#a0a0a0',
    animation: 'bounce 1.4s ease-in-out infinite both',
  },
  
  typingText: {
    fontSize: '12px',
    color: '#a0a0a0',
    fontStyle: 'italic',
  },
  
  inputArea: {
    padding: '20px',
    background: 'rgba(0, 0, 0, 0.2)',
    backdropFilter: 'blur(20px)',
    borderTop: '1px solid rgba(255, 255, 255, 0.1)',
  },
  
  inputContainer: {
    display: 'flex',
    gap: '12px',
    alignItems: 'center',
  },
  
  input: {
    flex: 1,
    padding: '12px 16px',
    fontSize: '14px',
    border: 'none',
    borderRadius: '25px',
    background: 'rgba(255, 255, 255, 0.9)',
    color: '#2d3748',
    outline: 'none',
    transition: 'all 0.3s ease',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
  },
  
  sendButton: {
    width: '44px',
    height: '44px',
    borderRadius: '50%',
    border: 'none',
    background: 'rgba(255, 255, 255, 0.2)',
    color: '#ffffff',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'all 0.3s ease',
    backdropFilter: 'blur(10px)',
  },
  
  sendButtonActive: {
    background: 'linear-gradient(135deg, #667eea, #764ba2)',
    boxShadow: '0 4px 12px rgba(102, 126, 234, 0.4)',
    transform: 'scale(1.05)',
  },
  
  sendIcon: {
    fontSize: '18px',
    fontWeight: 'bold',
  },
};

// Add CSS animations
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes messageSlide {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  
  @keyframes pulse {
    0%, 100% {
      opacity: 1;
    }
    50% {
      opacity: 0.7;
    }
  }
  
  @keyframes bounce {
    0%, 80%, 100% {
      transform: scale(0);
    }
    40% {
      transform: scale(1);
    }
  }
  
  .dot:nth-child(1) { animation-delay: -0.32s; }
  .dot:nth-child(2) { animation-delay: -0.16s; }
  .dot:nth-child(3) { animation-delay: 0s; }
  
  input:focus {
    box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.3) !important;
  }
  
  button:hover:not(:disabled) {
    transform: scale(1.1) !important;
  }
  
  button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;
document.head.appendChild(styleSheet);

function otherUser(user) {
  return user === 'User A' ? 'User B' : 'User A';
}

export default App;