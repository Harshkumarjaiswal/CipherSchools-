import React, { useState, useEffect, useMemo } from 'react';
import { SandpackProvider, SandpackCodeEditor, SandpackPreview } from '@codesandbox/sandpack-react';
import FileManager from './FileManager';
import Toolbar from './Toolbar';
import api from '../services/api';
import './IDE.css';

function IDE({ theme, toggleTheme }) {
  const [files, setFiles] = useState([
    { id: '1', name: 'App.js', content: defaultAppContent, language: 'javascript' },
    { id: '2', name: 'index.js', content: defaultIndexContent, language: 'javascript' },
    { id: '3', name: 'styles.css', content: defaultCSSContent, language: 'css' }
  ]);
  const [activeFileId, setActiveFileId] = useState('1');
  const [view, setView] = useState('split'); // 'editor', 'preview', 'split'
  const [projectId, setProjectId] = useState(null);
  const [autoSave, setAutoSave] = useState(true);

  // Load project on mount
  useEffect(() => {
    const savedProjectId = localStorage.getItem('cipherstudio-project-id');
    if (savedProjectId) {
      loadProject(savedProjectId);
    }
  }, []);

  // Load project from server (for future use with backend)
  // const loadProjectFromServer = async (id) => {
  //   try {
  //     const project = await api.getProject(id);
  //     setFiles(project.files);
  //     setProjectId(project.projectId);
  //     if (project.files.length > 0) {
  //       setActiveFileId(project.files[0].id);
  //     }
  //   } catch (error) {
  //     console.log('Server project not found, loading from localStorage');
  //     loadProject(id);
  //   }
  // };

  // Auto-save functionality
  useEffect(() => {
    if (autoSave && projectId) {
      const timeoutId = setTimeout(() => {
        saveProject();
      }, 2000);
      return () => clearTimeout(timeoutId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, autoSave]);

  const activeFile = files.find(f => f.id === activeFileId);
  const handleFileSelect = (fileId) => {
    setActiveFileId(fileId);
  };

  // Note: File content changes are handled by Sandpack automatically
  // const handleFileChange = (fileId, newContent) => {
  //   setFiles(prevFiles =>
  //     prevFiles.map(file =>
  //       file.id === fileId ? { ...file, content: newContent } : file
  //     )
  //   );
  // };

  const handleCreateFile = (name = 'new-file.js') => {
    const newFile = {
      id: Date.now().toString(),
      name,
      content: `// ${name}\n`,
      language: name.endsWith('.js') || name.endsWith('.jsx') ? 'javascript' : name.endsWith('.css') ? 'css' : 'javascript'
    };
    setFiles(prev => [...prev, newFile]);
    setActiveFileId(newFile.id);
  };

  const handleDeleteFile = (fileId) => {
    if (files.length === 1) {
      alert('Cannot delete the last file');
      return;
    }
    const newFiles = files.filter(f => f.id !== fileId);
    setFiles(newFiles);
    if (activeFileId === fileId) {
      setActiveFileId(newFiles[0].id);
    }
  };

  const handleRenameFile = (fileId, newName) => {
    setFiles(prevFiles =>
      prevFiles.map(file =>
        file.id === fileId ? { ...file, name: newName } : file
      )
    );
  };

  const saveProject = async () => {
    const currentProjectId = projectId || `project-${Date.now()}`;
    
    // Save to localStorage
    const project = {
      id: currentProjectId,
      files,
      timestamp: Date.now()
    };
    
    localStorage.setItem(`cipherstudio-project-${project.id}`, JSON.stringify(project));
    localStorage.setItem('cipherstudio-project-id', project.id);
    setProjectId(project.id);

    // Try to save to backend
    try {
      await api.updateProject(currentProjectId, {
        files,
        title: 'CipherStudio Project'
      });
    } catch (error) {
      // If update fails, try creating
      try {
        await api.createProject({
          projectId: currentProjectId,
          files,
          title: 'CipherStudio Project'
        });
      } catch (createError) {
        console.log('Backend not available, using localStorage only');
      }
    }
  };

  const loadProject = (id) => {
    const saved = localStorage.getItem(`cipherstudio-project-${id}`);
    if (saved) {
      const project = JSON.parse(saved);
      setFiles(project.files);
      setProjectId(id);
      if (project.files.length > 0) {
        setActiveFileId(project.files[0].id);
      }
    }
  };

  const createNewProject = () => {
    if (window.confirm('Create a new project? Current work will be saved.')) {
      saveProject();
      const newProjectId = `project-${Date.now()}`;
      setProjectId(newProjectId);
      setFiles([
        { id: '1', name: 'App.js', content: defaultAppContent, language: 'javascript' },
        { id: '2', name: 'index.js', content: defaultIndexContent, language: 'javascript' },
        { id: '3', name: 'styles.css', content: defaultCSSContent, language: 'css' }
      ]);
      setActiveFileId('1');
      localStorage.setItem('cipherstudio-project-id', newProjectId);
    }
  };

  // Helper functions for Sandpack
  const createSandpackFiles = (fileList) => {
    const sandpackFiles = {};
    fileList.forEach(file => {
      const path = `/${file.name}`;
      sandpackFiles[path] = {
        code: file.content,
        hidden: file.name === 'index.js' || file.name === 'package.json'
      };
    });
    
    // Ensure we have the required files for React
    if (!sandpackFiles['/index.js']) {
      sandpackFiles['/index.js'] = {
        code: defaultIndexContent,
        hidden: true
      };
    }
    
    return sandpackFiles;
  };

  const getActiveSandpackPath = (file) => {
    if (!file) return '/App.js';
    return `/${file.name}`;
  };

  const sandpackFiles = useMemo(() => createSandpackFiles(files), [files]);
  const activePath = getActiveSandpackPath(activeFile);

  return (
    <div className={`ide-container ${theme}`}>
      <Toolbar 
        theme={theme}
        toggleTheme={toggleTheme}
        onSave={saveProject}
        onCreateProject={createNewProject}
        view={view}
        setView={setView}
        autoSave={autoSave}
        setAutoSave={setAutoSave}
      />
      <div className={`ide-content ${view}`}>
        <FileManager
          files={files}
          activeFileId={activeFileId}
          onSelectFile={handleFileSelect}
          onDeleteFile={handleDeleteFile}
          onCreateFile={handleCreateFile}
          onRenameFile={handleRenameFile}
          theme={theme}
        />
        <SandpackProvider
          key={`provider-${files.map(f => f.id).join(',')}-${activePath}`}
          template="react"
          theme={theme}
          files={sandpackFiles}
          options={{
            activeFile: activePath,
            showNavigator: false
          }}
        >
          {view === 'editor' && (
            <div className="editor-section">
              <div className={`editor-header-section ${theme}`}>
                <span>{activeFile?.name || 'No file selected'}</span>
              </div>
              <SandpackCodeEditor
                showLineNumbers
                wrapContent
                closableTabs={false}
                initMode="user-visible"
              />
            </div>
          )}
          {view === 'preview' && (
            <div className="preview-section">
              <div className={`preview-header-section ${theme}`}>
                <span>Live Preview</span>
              </div>
              <SandpackPreview
                showNavigator={false}
                showRefreshButton
                showOpenInCodeSandbox={false}
              />
            </div>
          )}
          {view === 'split' && (
            <>
              <div className="editor-section">
                <div className={`editor-header-section ${theme}`}>
                  <span>{activeFile?.name || 'No file selected'}</span>
                </div>
                <SandpackCodeEditor
                  showLineNumbers
                  wrapContent
                  closableTabs={false}
                  initMode="user-visible"
                />
              </div>
              <div className="preview-section">
                <div className={`preview-header-section ${theme}`}>
                  <span>Live Preview</span>
                </div>
                <SandpackPreview
                  showNavigator={false}
                  showRefreshButton
                  showOpenInCodeSandbox={false}
                />
              </div>
            </>
          )}
        </SandpackProvider>
      </div>
    </div>
  );
}

const defaultAppContent = `import React, { useState } from 'react';
import './styles.css';

function App() {
  const [count, setCount] = useState(0);

  return (
    <div className="app">
      <h1>Welcome to CipherStudio!</h1>
      <p>This is your React IDE in the browser.</p>
      <div className="counter">
        <button onClick={() => setCount(count - 1)}>-</button>
        <span>{count}</span>
        <button onClick={() => setCount(count + 1)}>+</button>
      </div>
      <p>Edit this file to see live changes!</p>
    </div>
  );
}

export default App;
`;

const defaultIndexContent = `import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
`;

const defaultCSSContent = `* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen,
    Ubuntu, Cantarell, sans-serif;
}

.app {
  padding: 40px;
  max-width: 800px;
  margin: 0 auto;
  text-align: center;
}

.app h1 {
  color: #0078d4;
  margin-bottom: 20px;
  font-size: 2.5rem;
}

.app p {
  margin: 20px 0;
  color: #666;
  font-size: 1.1rem;
}

.counter {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20px;
  margin: 30px 0;
}

.counter button {
  padding: 10px 20px;
  font-size: 1.5rem;
  background-color: #0078d4;
  color: white;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.counter button:hover {
  background-color: #005a9e;
}

.counter span {
  font-size: 2rem;
  font-weight: bold;
  min-width: 60px;
}
`;

export default IDE;

