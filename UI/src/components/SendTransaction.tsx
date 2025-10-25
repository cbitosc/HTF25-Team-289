import { useState } from "react";
import { useWallet } from "@aptos-labs/wallet-adapter-react";

export default function SendTransaction() {
  const { account, signAndSubmitTransaction } = useWallet();
  const [txHash, setTxHash] = useState<string | null>(null);

  const sendTx = async () => {
    if (!account) return;

    const payload = {
      sender: account.address,
      data: {
        function: "0x1::coin::transfer",
        typeArguments: ["0x1::aptos_coin::AptosCoin"],
        functionArguments: [
          "0xYourFriendAddressHere", // replace with a testnet wallet
          100000 // 0.0001 APT
        ],
      },
    };

    try {
      const response = await signAndSubmitTransaction(payload);
      setTxHash(response.hash);
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className="p-4">
      <button
        className="px-3 py-1 bg-blue-600 text-white rounded"
        onClick={sendTx}
      >
        Send Test Transaction
      </button>
      {txHash && (
        <p>
          Tx Hash:{" "}
          <a
            href={`https://explorer.aptoslabs.com/txn/${txHash}?network=testnet`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {txHash}
          </a>
        </p>
      )}
    </div>
  );
}
