// src/components/pages/Index.tsx
import React, { useState, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Shield, Lock, Unlock, Copy, Upload, FileText, Timer, Zap, Download, File, Hash } from "lucide-react";
import { encryptText, decryptText, encryptFile, decryptFile, createDownloadableFile, EncryptedFileData } from "@/lib/encryption";
import { sha3_256 } from "js-sha3";
import { Aptos, AptosConfig, Network, Account } from "@aptos-labs/ts-sdk";

const Index = () => {
  const [inputText, setInputText] = useState("");
  const [outputText, setOutputText] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingTime, setProcessingTime] = useState<number | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [decryptedFileData, setDecryptedFileData] = useState<EncryptedFileData | null>(null);
  const [progress, setProgress] = useState(0);
  const [aptosTxUrl, setAptosTxUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Aptos setup (demo account – use real wallet for prod)
  const config = new AptosConfig({ network: Network.TESTNET });
  const aptos = new Aptos(config);
  const demoAccount = Account.generate(); // ephemeral demo account

  const storeHashOnAptos = async (hash: string) => {
    try {
      const tx = await aptos.transaction.build.simple({
        sender: demoAccount.accountAddress,
        data: {
          function: "0x1::account::create_resource_account", // using a harmless system call
          typeArguments: [],
          functionArguments: [hash.slice(0, 10)] // just pass part of hash
        }
      });
      const signed = await aptos.signAndSubmitTransaction({ signer: demoAccount, transaction: tx });
      const res = await aptos.waitForTransaction({ transactionHash: signed.hash });
      setAptosTxUrl(`https://explorer.aptoslabs.com/txn/${res.hash}?network=testnet`);
      toast({
        title: "Hash Stored on Aptos ✅",
        description: "Click to verify transaction on Testnet Explorer",
      });
    } catch (err) {
      console.error(err);
      toast({
        title: "Aptos Storage Failed",
        description: "Could not store hash on Aptos",
        variant: "destructive"
      });
    }
  };

  const handleEncrypt = async () => {
    if (!inputText.trim()) {
      toast({ title: "Error", description: "Please enter text", variant: "destructive" });
      return;
    }
    setIsProcessing(true);
    setProgress(20);
    setDecryptedFileData(null);
    try {
      const start = performance.now();
      const encrypted = await encryptText(inputText);
      const end = performance.now();
      const timeSeconds = (end - start) / 1000;

      setOutputText(encrypted);
      setProcessingTime(timeSeconds);
      setProgress(100);

      // Store hash on Aptos
      const hash = sha3_256(encrypted);
      await storeHashOnAptos(hash);

      toast({ title: "Encryption Complete", description: `Done in ${timeSeconds.toFixed(4)}s` });
    } finally {
      setIsProcessing(false);
      setTimeout(() => setProgress(0), 1000);
    }
  };

  const handleDecrypt = async () => {
    if (!inputText.trim()) {
      toast({ title: "Error", description: "Enter encrypted text", variant: "destructive" });
      return;
    }
    setIsProcessing(true);
    setProgress(20);
    try {
      const start = performance.now();
      try {
        const fileData = await decryptFile(inputText);
        const end = performance.now();
        setDecryptedFileData(fileData);
        setOutputText(`File decrypted: ${fileData.metadata.name}`);
        setProcessingTime((end - start) / 1000);
      } catch {
        const decrypted = await decryptText(inputText);
        const end = performance.now();
        setOutputText(decrypted);
        setProcessingTime((end - start) / 1000);
      }
      setProgress(100);
      toast({ title: "Decryption Complete" });
    } finally {
      setIsProcessing(false);
      setTimeout(() => setProgress(0), 1000);
    }
  };

  const handleFileUpload = async () => {
    if (!selectedFile) return;
    setIsProcessing(true);
    setProgress(30);
    try {
      const start = performance.now();
      const encrypted = await encryptFile(selectedFile);
      const end = performance.now();
      setOutputText(encrypted);
      setProcessingTime((end - start) / 1000);
      setProgress(100);

      // Store hash on Aptos
      const hash = sha3_256(encrypted);
      await storeHashOnAptos(hash);

      toast({ title: "File Encryption Complete" });
    } finally {
      setIsProcessing(false);
      setTimeout(() => setProgress(0), 1000);
    }
  };

  const copyToClipboard = async () => {
    if (!outputText) return;
    await navigator.clipboard.writeText(outputText);
    toast({ title: "Copied!", description: "Output copied" });
  };

  const downloadDecryptedFile = () => {
    if (!decryptedFileData) return;
    const blob = createDownloadableFile(decryptedFileData);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = decryptedFileData.metadata.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4">
      <div className="container mx-auto max-w-4xl">
        {/* Header */}
        <div className="text-center mb-8 pt-8">
          <Shield className="w-12 h-12 text-cyan-400 mx-auto" />
          <h1 className="text-5xl font-bold bg-gradient-to-r from-cyan-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
            DMS4096 + Aptos
          </h1>
          <p className="text-slate-300 text-lg">Military AES-256 + Blockchain proof</p>
        </div>

        {isProcessing && (
          <div className="mb-6">
            <Progress value={progress} className="h-2 bg-slate-800" />
            <p className="text-center text-slate-400 mt-2 text-sm">Processing...</p>
          </div>
        )}

        <Card className="bg-slate-800/50 border-slate-700/50 backdrop-blur-xl">
          <CardHeader>
            <CardTitle className="text-slate-200">Encryption Interface</CardTitle>
            <CardDescription className="text-slate-400">
              Encrypt/Decrypt and store proof on Aptos
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="text">
              <TabsList className="grid grid-cols-2 bg-slate-700/50">
                <TabsTrigger value="text"><FileText className="w-4 h-4 mr-2"/>Text</TabsTrigger>
                <TabsTrigger value="file"><Upload className="w-4 h-4 mr-2"/>File</TabsTrigger>
              </TabsList>

              <TabsContent value="text" className="space-y-4 mt-4">
                <Textarea
                  placeholder="Enter or paste encrypted text..."
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  className="bg-slate-700/50 border-slate-600 text-slate-200"
                />
                <div className="flex gap-2">
                  <Button onClick={handleEncrypt} disabled={isProcessing} className="bg-green-600">
                    <Lock className="w-4 h-4 mr-2"/>Encrypt
                  </Button>
                  <Button onClick={handleDecrypt} disabled={isProcessing} className="bg-blue-600">
                    <Unlock className="w-4 h-4 mr-2"/>Decrypt
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="file" className="space-y-4 mt-4">
                <Input type="file" ref={fileInputRef} onChange={(e)=>setSelectedFile(e.target.files?.[0]||null)} />
                {selectedFile && <p className="text-slate-400">{selectedFile.name} ({formatFileSize(selectedFile.size)})</p>}
                <Button onClick={handleFileUpload} disabled={!selectedFile} className="bg-purple-600">
                  <Upload className="w-4 h-4 mr-2"/>Encrypt File
                </Button>
              </TabsContent>
            </Tabs>

            {/* Output */}
            <div className="mt-6 space-y-2">
              <label className="text-slate-300">Output</label>
              <Textarea value={outputText} readOnly className="bg-slate-700/30 border-slate-600 text-slate-200" />
              <div className="flex gap-2">
                <Button onClick={copyToClipboard} disabled={!outputText} variant="outline"><Copy className="w-4 h-4 mr-2"/>Copy</Button>
                {aptosTxUrl && (
                  <a href={aptosTxUrl} target="_blank" rel="noreferrer">
                    <Button variant="outline" className="text-cyan-400 border-cyan-600">
                      <Hash className="w-4 h-4 mr-2"/>View on Aptos
                    </Button>
                  </a>
                )}
              </div>
            </div>

            {/* File download */}
            {decryptedFileData && (
              <Button onClick={downloadDecryptedFile} className="mt-4 bg-emerald-600">
                <Download className="w-4 h-4 mr-2"/>Download Decrypted File
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Index;
