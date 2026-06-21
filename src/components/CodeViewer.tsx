import React from 'react';
import { VERILOG_FILES, CodeFile } from '../types';
import { Folder, FileCode, Copy, Check, Download, Layers, ShieldCheck, Terminal } from 'lucide-react';

export default function CodeViewer() {
  const [selectedFilePath, setSelectedFilePath] = React.useState<string>('rtl/traffic_fsm.v');
  const [copied, setCopied] = React.useState(false);

  const selectedFile = Object.values(VERILOG_FILES).find((f) => f.path === selectedFilePath) || VERILOG_FILES['traffic_fsm.v'];

  const handleCopy = () => {
    navigator.clipboard.writeText(selectedFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = (file: CodeFile) => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Generate a bash script to fully instantiate the project files locally with one click!
  const generateSetupScript = () => {
    let script = `#!/bin/bash
# ==============================================================================
# FPGA-Based Traffic Light Controller - Automatic Workspace Initializer
# File: setup_project.sh
# Run command: chmod +x setup_project.sh && ./setup_project.sh
# ==============================================================================

echo "🚀 Initializing FPGA-Based Traffic Light Controller directory tree..."
mkdir -p rtl tb constraints simulation build/reports

`;

    Object.values(VERILOG_FILES).forEach((file) => {
      script += `echo "📦 Generating ${file.path}..."\n`;
      script += `cat << 'EOF' > ${file.path}\n`;
      script += file.content;
      script += `EOF\n\n`;
    });

    script += `echo "🌟 COMPLETE! All Verilog files, testbenches, constraints, and synthesis targets created."\n`;
    script += `echo "📁 Root: FPGA-Traffic-Light-Controller/"\n`;
    script += `echo "⚙️  Next Steps: Type 'yosys simulation/synth.ys' or load in Vivado to synthesize."\n`;

    const blob = new Blob([script], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'setup_project.sh';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Directory layout structures
  const tree = [
    {
      dir: 'rtl/',
      files: [
        { path: 'rtl/params.vh', label: 'params.vh (Timing pack)' },
        { path: 'rtl/clk_en.v', label: 'clk_en.v (Divider)' },
        { path: 'rtl/debounce_sync.v', label: 'debounce_sync.v (Input Sync)' },
        { path: 'rtl/timer.v', label: 'timer.v (Down Timer)' },
        { path: 'rtl/traffic_fsm.v', label: 'traffic_fsm.v (Core State-FSM)' },
        { path: 'rtl/top.v', label: 'top.v (Physical Wrapper)' },
      ],
    },
    {
      dir: 'tb/',
      files: [
        { path: 'tb/traffic_tb.v', label: 'traffic_tb.v (Self-Checking TB)' },
      ],
    },
    {
      dir: 'constraints/',
      files: [
        { path: 'constraints/top_nexys_a7.xdc', label: 'top_nexys_a7.xdc (Vivado)' },
        { path: 'constraints/top_ice40.pcf', label: 'top_ice40.pcf (Yosys)' },
      ],
    },
    {
      dir: 'simulation/',
      files: [
        { path: 'simulation/synth.ys', label: 'synth.ys (Synthesis Script)' },
      ],
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-slate-950 p-6 rounded-2xl border border-slate-800 shadow-2xl" id="verilog-codebase-panel">
      {/* Sidebar Explorer */}
      <div className="lg:col-span-4 flex flex-col bg-slate-900 border border-slate-800 p-4 rounded-xl">
        <div className="flex justify-between items-center mb-4 border-b border-slate-800 pb-2">
          <h4 className="font-display font-semibold text-sm text-slate-300">
            Vivado Sources Explorer
          </h4>
          <span className="text-[9px] font-mono bg-cyan-950 text-cyan-400 px-1.5 py-0.5 rounded">
            RTL Project Tree
          </span>
        </div>

        {/* Action Button to generate complete zip bash script */}
        <button
          onClick={generateSetupScript}
          className="mb-4 flex items-center justify-center gap-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-semibold py-2 px-3 rounded-lg shadow-lg cursor-pointer transform hover:-translate-y-0.5 active:translate-y-0 transition-all"
        >
          <Terminal className="w-4 h-4" />
          Download Setup-Script (.sh)
        </button>

        <p className="text-[10px] text-slate-400 italic mb-4 leading-relaxed">
          💡 Clicking above generates <code>setup_project.sh</code> which configures the full folder structure with a single terminal command.
        </p>

        {/* File Tree lists */}
        <div className="space-y-3 overflow-y-auto max-h-[360px] pr-1">
          {tree.map((folder) => (
            <div key={folder.dir} className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-400 font-bold font-mono">
                <Folder className="w-3.5 h-3.5 text-cyan-500" />
                {folder.dir}
              </div>
              <div className="pl-3 space-y-1 border-l border-slate-800 ml-1.5">
                {folder.files.map((file) => {
                  const isActive = selectedFilePath === file.path;
                  return (
                    <button
                      key={file.path}
                      onClick={() => setSelectedFilePath(file.path)}
                      className={`flex items-center gap-1.5 w-full text-left text-xs font-mono py-1 px-2 rounded-md cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-semibold'
                          : 'text-slate-400 hover:bg-slate-800 hover:text-slate-300 border border-transparent'
                      }`}
                    >
                      <FileCode className="w-3 h-3 text-slate-500" />
                      <span className="truncate">{file.label.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Code Text Editor View */}
      <div className="lg:col-span-8 flex flex-col bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        {/* Editor head tab */}
        <div className="flex flex-wrap items-center justify-between bg-slate-950 px-4 py-3 border-b border-slate-800 gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-500"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-green-500"></span>
            <span className="text-xs font-mono text-slate-300 ml-2 font-semibold">
              {selectedFile.path}
            </span>
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs px-2.5 py-1.5 rounded-md border border-slate-700 transition"
              title="Copy Code"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              onClick={() => handleDownload(selectedFile)}
              className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs px-2.5 py-1.5 rounded-md border border-slate-700 transition"
              title="Download File"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
          </div>
        </div>

        {/* File Description Block */}
        <div className="bg-cyan-950/20 px-4 py-2 text-xs border-b border-slate-800 text-slate-300 font-mono flex items-start gap-2">
          <Layers className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
          <span>{selectedFile.description}</span>
        </div>

        {/* Code Content Container */}
        <div className="p-4 overflow-auto max-h-[460px] bg-slate-950 text-slate-300 font-mono text-xs">
          <pre className="leading-5 select-text overflow-x-auto whitespace-pre">
            {selectedFile.content.split('\n').map((line, idx) => (
              <div key={idx} className="flex hover:bg-slate-900/60 transition-colors">
                <span className="w-8 shrink-0 text-slate-600 text-right pr-3 border-r border-slate-800 select-none mr-3">
                  {idx + 1}
                </span>
                <code className="text-slate-300 font-mono">{line}</code>
              </div>
            ))}
          </pre>
        </div>
      </div>
    </div>
  );
}
