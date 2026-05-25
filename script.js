const defaultContractAddress = '0x985162b3019c8Ec72e6a1b139f0D7c98805bcac8';
const requiredChainId = 11155111;
const requiredChainIdHex = '0xaa36a7';

const abi = [
  'function verifyShoe(uint256 _id) public view returns (string memory, string memory, string memory, bool)'
];

const sepoliaNetworkConfig = {
  chainId: requiredChainIdHex,
  chainName: 'Sepolia Test Network',
  nativeCurrency: {
    name: 'Sepolia Ether',
    symbol: 'ETH',
    decimals: 18
  },
  rpcUrls: ['https://rpc.sepolia.org'],
  blockExplorerUrls: ['https://sepolia.etherscan.io']
};

async function ensureCorrectNetwork(provider) {
  const network = await provider.getNetwork();
  if (Number(network.chainId) === requiredChainId) {
    return;
  }

  try {
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: requiredChainIdHex }]
    });
  } catch (switchError) {
    if (switchError && switchError.code === 4902) {
      await window.ethereum.request({
        method: 'wallet_addEthereumChain',
        params: [sepoliaNetworkConfig]
      });
      return;
    }

    throw new Error('Please switch your wallet to Sepolia to verify this product.');
  }

  const updatedNetwork = await provider.getNetwork();
  if (Number(updatedNetwork.chainId) !== requiredChainId) {
    throw new Error('Unable to switch to Sepolia. Please connect your wallet to the Sepolia network.');
  }
}

function getCurrentContractAddress() {
  const input = document.getElementById('contractAddress');
  if (!input) {
    return defaultContractAddress;
  }

  const value = input.value.trim();
  return value || defaultContractAddress;
}

function loadSavedContractAddress() {
  const input = document.getElementById('contractAddress');
  if (!input) {
    return;
  }

  const savedAddress = localStorage.getItem('shoeContractAddress');
  input.value = savedAddress || defaultContractAddress;
}

function saveCurrentContractAddress() {
  const address = getCurrentContractAddress();
  if (!address) {
    return;
  }

  localStorage.setItem('shoeContractAddress', address);
}

function renderResult(content, isValid) {
  const result = document.getElementById('result');
  result.className = isValid ? 'result-card valid' : 'result-card invalid';
  result.innerHTML = content;
}

function updateScanStatus(message, isSuccess) {
  const status = document.getElementById('scanStatus');
  if (!status) return;
  status.textContent = message;
  status.className = isSuccess ? 'scan-status success' : 'scan-status failure';
}

async function connectContract() {
  if (!window.ethereum) {
    alert('Install MetaMask');
    return null;
  }

  const contractAddress = getCurrentContractAddress();
  saveCurrentContractAddress();

  if (!contractAddress || contractAddress === '0x') {
    throw new Error('Please paste the deployed Sepolia contract address into the Contract Address field.');
  }

  await window.ethereum.request({
    method: 'eth_requestAccounts'
  });

  const provider = new ethers.providers.Web3Provider(window.ethereum);
  await ensureCorrectNetwork(provider);

  const code = await provider.getCode(contractAddress);
  if (code === '0x') {
    throw new Error('The address you entered is not a deployed contract on Sepolia. Paste the exact contract address from Remix and try again.');
  }

  const signer = provider.getSigner();
  return new ethers.Contract(contractAddress, abi, signer);
}

function formatBlockchainResult(result) {
  const [name, manufacturer, batch, verified] = result;
  const displayName = name || 'Unknown Shoe';
  const displayManufacturer = manufacturer || 'N/A';
  const displayBatch = batch || 'N/A';
  const status = verified ? 'Authentic' : 'Not Verified';

  return `
    <div class="product-header">✔ ${displayName}</div>
    <ul class="product-details">
      <li><span>Manufacturer:</span> ${displayManufacturer}</li>
      <li><span>Batch:</span> ${displayBatch}</li>
      <li><span>Status:</span> ${status}</li>
      <li><span>Blockchain:</span> Ethereum</li>
    </ul>
  `;
}

async function verifyProductFromChain(id) {
  const contract = await connectContract();
  if (!contract) {
    return;
  }

  const result = await contract.verifyShoe(id);
  const [name, manufacturer, batch, verified] = result;

  if (!name && !manufacturer && !batch && !verified) {
    throw new Error(`Product ID ${id} is not registered on the blockchain.`);
  }

  renderResult(formatBlockchainResult(result), Boolean(verified));
  updateScanStatus(`Product verified successfully: ID ${id}`, true);
  setQrImageForId(id);
  showDetails();
}

function verifyProductById(id) {
  verifyProductFromChain(id).catch((error) => {
    renderResult(`✖ ${error.message || 'Unable to verify product.'}`, false);
    updateScanStatus(`Verification failed: ${error.message || 'unknown error'}`, false);
    setQrImageDefault();
    showDetails();
  });
}

function verify() {
  const id = document.getElementById('pid').value.trim();
  if (!id) {
    renderResult('Please enter a shoe ID or scan a product QR code.', false);
    updateScanStatus('Verification failed: no ID entered.', false);
    return;
  }

  verifyProductById(Number(id));
}

function parseQrData(data) {
  const trimmed = data.trim();
  if (/^\d+$/.test(trimmed)) {
    return trimmed;
  }

  const match = trimmed.match(/product\/(\d+)/i);
  return match ? match[1] : null;
}

function scanProduct() {
  const qrData = document.getElementById('qrData').value.trim();
  const link = qrData || 'https://verify-product.com/product/101';
  const scannedId = parseQrData(link);

  if (!scannedId) {
    renderResult('✖ Invalid QR data. Enter a link like https://verify-product.com/product/101', false);
    updateScanStatus('Scan failed: invalid QR data.', false);
    return;
  }

  document.getElementById('pid').value = scannedId;
  document.getElementById('qrData').value = link;
  verifyProductById(Number(scannedId));
}

function fillSampleQr() {
  document.getElementById('qrData').value = 'https://verify-product.com/product/101';
  scanProduct();
}

function setQrImageForId(id) {
  const img = document.getElementById('qrImage');
  if (!img) return;

  img.onerror = function () {
    this.onerror = null;
    this.src = 'qr-code.svg';
  };

  img.src = `qr-${id}.png`;
}

function setQrImageDefault() {
  const img = document.getElementById('qrImage');
  if (!img) return;
  img.onerror = null;
  img.src = 'qr-code.svg';
}

function showDetails() {
  const result = document.getElementById('result');
  const btn = document.getElementById('toggleDetailsBtn');
  if (result) result.style.display = 'block';
  if (btn) {
    btn.style.display = 'inline-block';
    btn.textContent = 'Hide Details';
  }
}

function hideDetails() {
  const result = document.getElementById('result');
  const btn = document.getElementById('toggleDetailsBtn');
  if (result) result.style.display = 'none';
  if (btn) {
    btn.textContent = 'Show Details';
  }
}

function toggleDetails() {
  const result = document.getElementById('result');
  const btn = document.getElementById('toggleDetailsBtn');
  if (!result) return;
  if (result.style.display === 'none' || getComputedStyle(result).display === 'none') {
    showDetails();
  } else {
    hideDetails();
  }
}

window.addEventListener('load', () => {
  loadSavedContractAddress();
  renderResult('<p class="result-message">Scan a product or enter its ID to verify authenticity.</p>', false);
  updateScanStatus('Ready to scan.', true);

  const result = document.getElementById('result');
  const btn = document.getElementById('toggleDetailsBtn');
  if (result) result.style.display = 'none';
  if (btn) btn.style.display = 'none';
});