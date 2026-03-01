import { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';

function App() {
  const [sic, setSic] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState(null);
  const [error, setError] = useState(null);
  const [serverStatus, setServerStatus] = useState(null);

  // API base URL - change this in production
  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

  // Check server health on component mount
  useEffect(() => {
    checkServerHealth();
  }, []);

  const checkServerHealth = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/health`);
      setServerStatus(response.data);
    } catch (err) {
      console.error('Server health check failed:', err);
      setServerStatus({ status: 'ERROR', message: 'Cannot connect to server' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Convert SIC to uppercase and trim
    const uppercaseSic = sic.toUpperCase().trim();
    
    if (!uppercaseSic) {
      setError('Please enter a SIC');
      return;
    }

    // Basic SIC validation
    if (uppercaseSic.length < 5 || uppercaseSic.length > 15) {
      setError('SIC should be between 5 and 15 characters');
      return;
    }

    setLoading(true);
    setError(null);
    setResponse(null);

    try {
      console.log('Fetching attendance for SIC:', uppercaseSic);
      
      const response = await axios.get(`${API_BASE_URL}/attendance`, {
        params: { sic: uppercaseSic },
        timeout: 15000, // 15 second timeout
        headers: {
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8'
        }
      });

      // Parse the HTML response
      const htmlText = response.data;
      
      // Create a temporary DOM element to parse the HTML
      const parser = new DOMParser();
      const doc = parser.parseFromString(htmlText, 'text/html');
      
      // Extract student information with error handling
      const extractText = (selector, index = 0) => {
        try {
          const element = doc.querySelectorAll(selector)[index];
          return element ? element.textContent.trim() : 'N/A';
        } catch {
          return 'N/A';
        }
      };

      // Get student name (first span after label)
      const nameElement = doc.querySelector('label span');
      const name = nameElement ? nameElement.textContent.trim() : 'N/A';
      
      // Get course (second label's span)
      const courseElement = doc.querySelectorAll('label')[1]?.querySelector('span');
      const course = courseElement ? courseElement.textContent.trim() : 'N/A';
      
      // Get image source
      const imgElement = doc.querySelector('img');
      // const imgSrc = imgElement ? imgElement.src : null;
      const imgSrc = imgElement ? imgElement.getAttribute('src') : null;
      
      // Get attendance status
      const statusElement = doc.querySelector('h3');
      const status = statusElement ? statusElement.textContent.trim() : 'Attendance status unknown';
      
      // Get any additional text
      const additionalInfo = extractText('.additional-info, .message, p:not(:empty)');

      setResponse({
        status,
        name,
        course,
        imgSrc,
        sic: uppercaseSic,
        additionalInfo,
        rawHtml: htmlText // Keep raw HTML for debugging if needed
      });
      
    } catch (err) {
      console.error('Error fetching attendance:', err);
      
      if (err.code === 'ECONNABORTED') {
        setError('Request timed out. Please try again.');
      } else if (err.response) {
        // The request was made and the server responded with a status code
        // that falls out of the range of 2xx
        const errorMessage = err.response.data?.message || err.response.data?.error || 'Server error occurred';
        setError(`Error: ${errorMessage}`);
      } else if (err.request) {
        // The request was made but no response was received
        setError('Cannot connect to server. Please check if the server is running.');
      } else {
        // Something happened in setting up the request that triggered an Error
        setError('Failed to fetch attendance data. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSicChange = (e) => {
    setSic(e.target.value);
    // Clear error when user starts typing
    if (error) setError(null);
  };

  return (
    <div className="app">
      <div className="container">
        <header className="header">
          <h1 className='Hostel-Attendance-text'>Hostel Attendance</h1>
          <p>Enter Student SIC to mark attendance</p>
          {serverStatus && (
            <div className={`server-status ${serverStatus.status === 'OK' ? 'online' : 'offline'}`}>
              {serverStatus.status === 'OK' ? '🟢 Server Online' : '🔴 Server Offline'}
            </div>
          )}
        </header>

        <form onSubmit={handleSubmit} className="attendance-form">
          <div className="input-group">
            <label htmlFor="sic">
              Student SIC
              <span className="required-star">*</span>
            </label>
            <input
              type="text"
              id="sic"
              value={sic}
              onChange={handleSicChange}
              placeholder="Enter SIC (e.g., 22BCSI16)"
              className={`sic-input ${error ? 'error' : ''}`}
              autoComplete="off"
              autoCapitalize="characters"
              disabled={loading}
              maxLength={15}
            />
            <small className="input-hint">
              ℹ️ SIC will be automatically converted to uppercase
            </small>
          </div>

          <button 
            type="submit" 
            disabled={loading || !sic.trim()}
            className={`submit-button ${loading ? 'loading' : ''}`}
          >
            {loading ? (
              <>
                <span className="spinner"></span>
                Processing...
              </>
            ) : (
              'Mark Attendance'
            )}
          </button>
        </form>

        {error && (
          <div className="error-message">
            <strong>⚠️ Error:</strong> {error}
          </div>
        )}

        {response && (
          <div className="response-container">
            <h2>Attendance Status</h2>
            
            <div className={`status-badge ${response.status.includes('already') ? 'warning' : 'success'}`}>
              {response.status}
            </div>
            
            <div className="student-card">
              {response.imgSrc ? (
                <div className="student-photo">
                  <img 
                    src={response.imgSrc} 
                    alt={`${response.name}'s profile`}
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src = 'https://via.placeholder.com/120x140?text=No+Photo';
                    }}
                    loading="lazy"
                  />
                </div>
              ) : (
                <div className="student-photo placeholder">
                  <div className="no-photo">📸</div>
                </div>
              )}
              
              <div className="student-details">
                <div className="detail-row">
                  <span className="detail-label">Student Name:</span>
                  <span className="detail-value">{response.name}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Course:</span>
                  <span className="detail-value">{response.course}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">SIC:</span>
                  <span className="detail-value">{response.sic}</span>
                </div>
                {response.additionalInfo && response.additionalInfo !== 'N/A' && (
                  <div className="detail-row">
                    <span className="detail-label">Additional Info:</span>
                    <span className="detail-value">{response.additionalInfo}</span>
                  </div>
                )}
              </div>
            </div>
            
            
          </div>
        )}
      </div>
    </div>
  );
}

export default App;