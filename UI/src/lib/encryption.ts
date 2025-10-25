
// DMS4096 Encryption Logic - Client-side implementation
// Replicates the Python AES-256-CBC encryption with 4096-bit key generation

interface FileMetadata {
  name: string;
  type: string;
  size: number;
  lastModified: number;
}

interface EncryptedFileData {
  metadata: FileMetadata;
  content: string;
}

class DMS4096 {
  private key: CryptoKey | null = null;
  private rawKey: Uint8Array | null = null;

  async initialize() {
    if (!this.key) {
      // Generate a strong 512-byte (4096-bit) key, then hash to 256-bit for AES
      const strongKey = crypto.getRandomValues(new Uint8Array(512));
      const keyHash = await crypto.subtle.digest('SHA-256', strongKey);
      this.rawKey = new Uint8Array(keyHash);
      
      // Import the key for AES-CBC
      this.key = await crypto.subtle.importKey(
        'raw',
        this.rawKey,
        { name: 'AES-CBC' },
        false,
        ['encrypt', 'decrypt']
      );
    }
  }

  async encrypt(plaintext: string): Promise<string> {
    await this.initialize();
    
    const encoder = new TextEncoder();
    const data = encoder.encode(plaintext);
    
    // Generate random IV (16 bytes for AES)
    const iv = crypto.getRandomValues(new Uint8Array(16));
    
    // Encrypt using AES-256-CBC
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-CBC', iv },
      this.key!,
      data
    );
    
    // Combine IV + encrypted data and convert to hex
    const combined = new Uint8Array(iv.length + encrypted.byteLength);
    combined.set(iv);
    combined.set(new Uint8Array(encrypted), iv.length);
    
    return Array.from(combined)
      .map(byte => byte.toString(16).padStart(2, '0'))
      .join('');
  }

  async decrypt(encryptedHex: string): Promise<string> {
    await this.initialize();
    
    // Convert hex to bytes
    const encryptedBytes = new Uint8Array(
      encryptedHex.match(/.{2}/g)!.map(byte => parseInt(byte, 16))
    );
    
    // Extract IV (first 16 bytes) and encrypted data
    const iv = encryptedBytes.slice(0, 16);
    const encryptedData = encryptedBytes.slice(16);
    
    // Decrypt using AES-256-CBC
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-CBC', iv },
      this.key!,
      encryptedData
    );
    
    // Convert back to string
    const decoder = new TextDecoder();
    return decoder.decode(decrypted);
  }

  async encryptFileWithMetadata(file: File): Promise<string> {
    await this.initialize();
    
    const fileContent = await this.readFileAsArrayBuffer(file);
    const base64Content = this.arrayBufferToBase64(fileContent);
    
    const fileData: EncryptedFileData = {
      metadata: {
        name: file.name,
        type: file.type,
        size: file.size,
        lastModified: file.lastModified
      },
      content: base64Content
    };
    
    const jsonString = JSON.stringify(fileData);
    return await this.encrypt(jsonString);
  }

  async decryptFileWithMetadata(encryptedHex: string): Promise<EncryptedFileData> {
    const decryptedJson = await this.decrypt(encryptedHex);
    return JSON.parse(decryptedJson);
  }

  private readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsArrayBuffer(file);
    });
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
  }

  createDownloadableFile(fileData: EncryptedFileData): Blob {
    const arrayBuffer = this.base64ToArrayBuffer(fileData.content);
    return new Blob([arrayBuffer], { type: fileData.metadata.type });
  }
}

// Global instance
const dms = new DMS4096();

export const encryptText = async (text: string): Promise<string> => {
  return await dms.encrypt(text);
};

export const decryptText = async (encryptedText: string): Promise<string> => {
  return await dms.decrypt(encryptedText);
};

export const encryptFile = async (file: File): Promise<string> => {
  return await dms.encryptFileWithMetadata(file);
};

export const decryptFile = async (encryptedText: string): Promise<EncryptedFileData> => {
  return await dms.decryptFileWithMetadata(encryptedText);
};

export const createDownloadableFile = (fileData: EncryptedFileData): Blob => {
  return dms.createDownloadableFile(fileData);
};

export type { EncryptedFileData, FileMetadata };
