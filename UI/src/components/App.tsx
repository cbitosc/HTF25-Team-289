// src/components/pages/AppHash.tsx
import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Hash, Upload, Shield } from "lucide-react";
import { sha3_256 } from "js-sha3";
import { Aptos, AptosConfig, Network, Account } from "@aptos-labs/ts-sdk";

const AppHash = () => {
  const [input, setInput] = useState("");
  const [hash, setHash] = useState("");
  const [aptosTxUrl, setAptosTxUrl] = useState<string | null>(null);
  const { toast } = useToast();

  // Aptos setup (demo account)
  const config = new AptosConfig({ network: Network.TESTNET });
  const aptos = new Aptos(config);
  const demoAccount = Account.generate();

  const handleGenerateHash = async () => {
    if (!input.trim()) {
      toast({ title: "Error", description: "Please enter some text", variant: "destructive" });
      return;
    }

    const newHash = sha3_256(input);
    setHash(newHash);

    try {
      // Store hash on Aptos Testnet
      const tx = await aptos.transaction.build.simple({
        sender: demoAccount.accountAddress,
        data: {
          function: "0x1::account::create_resource_account",
          typeArguments: [],
          functionArguments: [newHash.slice(0, 10)], // only partial hash
        },
      });
      const signed = await aptos.signAndSubmitTransaction({ signer: demoAccount, transaction: tx });
      const res = await aptos.waitForTransaction({ transactionHash: signed.hash });

      setAptosTxUrl(`https://explorer.aptoslabs.com/txn/${res.hash}?network=testnet`);

      toast({
        title: "Hash Stored on Aptos ✅",
        description: "View it on Aptos Testnet Explorer",
      });
    } catch (err) {
      console.error(err);
      toast({
        title: "Aptos Error",
        description: "Failed to store hash",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-6">
      <div className="container mx-auto max-w-3xl">
        <Card className="bg-slate-800/50 border-slate-700/50 backdrop-blur-xl">
          <CardHeader>
            <Shield className="w-10 h-10 text-cyan-400 mb-2" />
            <CardTitle className="text-slate-200">Aptos Hash Demo</CardTitle>
            <CardDescription className="text-slate-400">
              Generate a hash and store proof on Aptos blockchain
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="Enter some text..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="bg-slate-700/50 border-slate-600 text-slate-200 mb-4"
            />

            <Button onClick={handleGenerateHash} className="bg-green-600">
              <Upload className="w-4 h-4 mr-2" /> Generate & Store Hash
            </Button>

            {hash && (
              <div className="mt-6">
                <label className="text-slate-300">Generated Hash:</label>
                <Input value={hash} readOnly className="bg-slate-700/30 border-slate-600 text-slate-200 mt-2" />
              </div>
            )}

            {aptosTxUrl && (
              <div className="mt-4">
                <a href={aptosTxUrl} target="_blank" rel="noreferrer">
                  <Button variant="outline" className="text-cyan-400 border-cyan-600">
                    <Hash className="w-4 h-4 mr-2" /> View on Aptos Explorer
                  </Button>
                </a>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AppHash;
