const form = document.getElementById("kitForm");
const kitList = document.getElementById("kitList");
const totalCount = document.getElementById("totalCount");
const search = document.getElementById("search");

const gradeFilter = document.getElementById("gradeFilter");
const statusFilter = document.getElementById("statusFilter");
const resultCount = document.getElementById("resultCount");

const imageInput = document.getElementById("image");
const imagePreview = document.getElementById("imagePreview");
const imagePreviewContainer =
  document.getElementById("imagePreviewContainer");

const barcodeInput = document.getElementById("barcode");
const nameInput = document.getElementById("name");
const makerInput = document.getElementById("maker");

const newMakerNameInput = document.getElementById("newMakerName");
const addMakerButton = document.getElementById("addMakerButton");
const makerList = document.getElementById("makerList");

const scanButton = document.getElementById("scanButton");
const stopScanButton = document.getElementById("stopScanButton");
const scannerContainer = document.getElementById("scannerContainer");
const scannerMessage = document.getElementById("scannerMessage");

const backupButton = document.getElementById("backupButton");
const restoreFile = document.getElementById("restoreFile");

const STORAGE_KEY = "modelKitInventory";

const statusOptions = [
  "未製作",
  "製作中",
  "完成"
];

let kits = JSON.parse(
  localStorage.getItem(STORAGE_KEY) || "[]"
);

const MAKER_STORAGE_KEY = "modelKitMakers";

let makers = JSON.parse(
  localStorage.getItem(MAKER_STORAGE_KEY) || "[]"
);

// 既存商品のメーカーも一覧に取り込む
kits.forEach(kit => {
  if (kit.maker && !makers.includes(kit.maker)) {
    makers.push(kit.maker);
  }
});

// メーカー一覧を保存
function saveMakers() {
  try {
    localStorage.setItem(
      MAKER_STORAGE_KEY,
      JSON.stringify(makers)
    );

    return true;
  } catch (error) {
    alert("メーカー一覧を保存できませんでした。");
    return false;
  }
}

// メーカー選択欄を更新
function updateMakerSelect(selectedMaker = "") {
  makerInput.innerHTML = "";

  const defaultOption = document.createElement("option");
  defaultOption.value = "";
  defaultOption.textContent = "メーカーを選択";
  makerInput.appendChild(defaultOption);

  makers.forEach(makerName => {
    const option = document.createElement("option");
    option.value = makerName;
    option.textContent = makerName;
    makerInput.appendChild(option);
  });

  makerInput.value = selectedMaker;
}

// メーカー管理一覧を表示
function displayMakers() {
  makerList.innerHTML = "";

  makers.forEach(makerName => {
    const item = document.createElement("div");
    item.className = "maker-item";

    const name = document.createElement("span");
    name.textContent = makerName;

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "削除";
    deleteButton.className = "delete-button";

    deleteButton.addEventListener("click", () => {
      const confirmed = confirm(
        "メーカー「" + makerName + "」を一覧から削除しますか？\n\n" +
        "登録済み商品のメーカー情報は変更されません。"
      );

      if (!confirmed) {
        return;
      }

      makers = makers.filter(maker => maker !== makerName);
      saveMakers();
      updateMakerSelect();
      displayMakers();
    });

    item.append(name, deleteButton);
    makerList.appendChild(item);
  });
}

// メーカーを追加
addMakerButton.addEventListener("click", () => {
  const makerName = newMakerNameInput.value.trim();

  if (!makerName) {
    alert("メーカー名を入力してください。");
    return;
  }

  if (makers.includes(makerName)) {
    alert("このメーカーはすでに登録されています。");
    return;
  }

  makers.push(makerName);

  if (!saveMakers()) {
    makers.pop();
    return;
  }

  updateMakerSelect(makerName);
  displayMakers();
  newMakerNameInput.value = "";
});

// バーコード読み取り機
let barcodeScanner = null;
let scannerRunning = false;

// データを保存
function saveKits() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(kits)
    );

    return true;
  } catch (error) {
    alert(
      "保存できませんでした。画像の容量が大きすぎる可能性があります。"
    );

    return false;
  }
}

// 画像を縮小・圧縮
function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = event => {
      const image = new Image();

      image.onload = () => {
        const maxSize = 600;

        let width = image.width;
        let height = image.height;

        if (width > maxSize || height > maxSize) {
          const scale =
            maxSize / Math.max(width, height);

          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const context = canvas.getContext("2d");

        context.drawImage(
          image,
          0,
          0,
          width,
          height
        );

        const compressedImage = canvas.toDataURL(
          "image/jpeg",
          0.7
        );

        resolve(compressedImage);
      };

      image.onerror = () => {
        reject(new Error("画像を読み込めませんでした"));
      };

      image.src = event.target.result;
    };

    reader.onerror = () => {
      reject(new Error("ファイルを読み込めませんでした"));
    };

    reader.readAsDataURL(file);
  });
}

// 画像プレビュー
imageInput.addEventListener("change", () => {
  const file = imageInput.files[0];

  if (!file) {
    imagePreviewContainer.hidden = true;
    imagePreview.src = "";
    return;
  }

  const reader = new FileReader();

  reader.onload = event => {
    imagePreview.src = event.target.result;
    imagePreviewContainer.hidden = false;
  };

  reader.readAsDataURL(file);
});

// JANコードから商品情報を取得（ProductGuru API）
async function lookupProductInfo(rawBarcode, showMessage = true) {
  const barcode = String(rawBarcode || "").trim();

  if (!/^\d{8,14}$/.test(barcode)) {
    if (showMessage) {
      alert("JANコードは8～14桁の数字で入力してください。");
    }
    return false;
  }

  scannerMessage.textContent = "JANコードから商品情報を検索しています…";

  try {
    const response = await fetch(
      "https://myproduct.guru/lookup/" + encodeURIComponent(barcode) + ".json"
    );

    if (response.status === 404) {
      scannerMessage.textContent = "商品情報が見つかりませんでした";
      if (showMessage) {
        alert(
          "このJANコードの商品情報は見つかりませんでした。\n" +
          "商品名・メーカーを手入力してください。"
        );
      }
      return false;
    }

    if (!response.ok) {
      throw new Error("商品情報APIの応答：" + response.status);
    }

    const data = await response.json();
    const productName = String(
      data.name || data.product_name || data.title || ""
    ).trim();
    const productMaker = String(
      data.manufacturer || data.brand || ""
    ).trim();

    if (!productName && !productMaker) {
      scannerMessage.textContent = "商品情報がありませんでした";
      if (showMessage) {
        alert(
          "JANコードは検索できましたが、商品名・メーカー情報がありません。\n" +
                    "手入力してください。"
        );
      }
      return false;
    }

    // 既に入力されている内容は上書きしない
    if (productName && !nameInput.value.trim()) {
      nameInput.value = productName;
    }

    if (productMaker) {
      if (!makers.includes(productMaker)) {
        makers.push(productMaker);
        saveMakers();
        displayMakers();
      }

      if (!makerInput.value) {
        updateMakerSelect(productMaker);
      }
    }

    scannerMessage.textContent = "商品情報を取得しました";

    if (showMessage) {
      const details = [];
      if (productName) details.push("商品名：" + productName);
      if (productMaker) details.push("メーカー：" + productMaker);

      alert(
        "商品情報を取得しました。\n\n" +
        details.join("\n") +
        "\n\nデータ提供：ProductGuru\nhttps://myproduct.guru"
      );
    }

    return true;

  } catch (error) {
    console.error("JANコードの商品検索に失敗しました", error);
    scannerMessage.textContent = "商品情報の検索に失敗しました";

    if (showMessage) {
      alert(
        "商品情報を検索できませんでした。\n" +
        "インターネット接続を確認し、商品名・メーカーを手入力してください。"
      );
    }

    return false;
  }
}

// JANコードを手入力・貼り付けした場合も、入力欄から離れると検索
barcodeInput.addEventListener("change", () => {
  lookupProductInfo(barcodeInput.value);
});

// バーコード読み取りを開始
async function startBarcodeScanner() {
  if (scannerRunning) {
    return;
  }

  if (!window.Html5Qrcode) {
    alert(
      "バーコード読み取り機能を読み込めませんでした。\n" +
      "インターネット接続を確認してください。"
    );
    return;
  }

  scannerContainer.hidden = false;
  scanButton.hidden = true;
  stopScanButton.hidden = false;

  scannerMessage.textContent =
    "バーコードをカメラに映してください";

  try {
    barcodeScanner = new Html5Qrcode("scanner");

    await barcodeScanner.start(
      { facingMode: "environment" },
      {
        fps: 10,
        qrbox: {
          width: 250,
          height: 120
        },
        formatsToSupport: [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E
        ]
      },
      async decodedText => {
        // 読み取ったコードを入力欄へ入れる
        barcodeInput.value = decodedText;

        scannerMessage.textContent =
          "読み取り成功：" + decodedText;

        await stopBarcodeScanner();

        // JANコードから商品名・メーカーを自動取得
        await lookupProductInfo(decodedText);

        // 商品名欄へ移動
        nameInput.focus();
      },
      () => {
        // 読み取り途中のエラーは無視
      }
    );

    scannerRunning = true;

  } catch (error) {
    scannerContainer.hidden = true;
    scanButton.hidden = false;
    stopScanButton.hidden = true;

    alert(
      "カメラを起動できませんでした。\n\n" +
      "Safariのカメラ使用許可を確認してください。"
    );

    barcodeScanner = null;
  }
}

// バーコード読み取りを停止
async function stopBarcodeScanner() {
  if (!barcodeScanner) {
    scannerRunning = false;
    return;
  }

  try {
    if (scannerRunning) {
      await barcodeScanner.stop();
    }

    barcodeScanner.clear();

  } catch (error) {
    // 停止処理中のエラーは無視
  }

  barcodeScanner = null;
  scannerRunning = false;

  scannerContainer.hidden = true;
  scanButton.hidden = false;
  stopScanButton.hidden = true;
}

scanButton.addEventListener(
  "click",
  startBarcodeScanner
);

stopScanButton.addEventListener(
  "click",
  stopBarcodeScanner
);

// 検索・絞り込み
function getFilteredKits() {
  const keyword = search.value.toLowerCase();
  const selectedGrade = gradeFilter.value;
  const selectedStatus = statusFilter.value;

  return kits.filter(kit => {
    const matchesName =
      kit.name.toLowerCase().includes(keyword);

    const matchesGrade =
      selectedGrade === "all" ||
      kit.grade === selectedGrade;

    const matchesStatus =
      selectedStatus === "all" ||
      kit.status === selectedStatus;

    return matchesName &&
      matchesGrade &&
      matchesStatus;
  });
}

// 在庫一覧表示
function displayKits() {
  kitList.innerHTML = "";

  const filteredKits = getFilteredKits();

  filteredKits.forEach(kit => {
    const item = document.createElement("div");
    item.className = "kit-item";

    if (kit.image) {
      const image = document.createElement("img");

      image.src = kit.image;
      image.alt = kit.name;
      image.className = "kit-image";

      item.appendChild(image);
    }

    const title = document.createElement("h3");
    title.textContent = kit.name;

    const maker = document.createElement("p");
    maker.textContent =
      "メーカー：" + (kit.maker || "未登録");

    const grade = document.createElement("p");
    grade.textContent = "グレード：" + kit.grade;

    const barcode = document.createElement("p");
    barcode.textContent =
      "JANコード：" + (kit.barcode || "未登録");

    const price = document.createElement("p");

    if (kit.price !== "" && kit.price != null) {
      price.textContent =
        "購入価格：" +
        Number(kit.price).toLocaleString() +
        "円";
    } else {
      price.textContent = "購入価格：未登録";
    }

    const purchaseDate = document.createElement("p");
    purchaseDate.textContent =
      "購入日：" + (kit.purchaseDate || "未登録");

    const statusLabel = document.createElement("p");
    statusLabel.textContent = "製作状況：";

    const statusSelect = document.createElement("select");
    statusSelect.className = "status-select";

    statusOptions.forEach(status => {
      const option = document.createElement("option");

      option.value = status;
      option.textContent = status;

      statusSelect.appendChild(option);
    });

    statusSelect.value = kit.status || "未製作";

    statusSelect.addEventListener("change", () => {
      kit.status = statusSelect.value;

      saveKits();
      displayKits();
    });

    const deleteButton = document.createElement("button");

    deleteButton.textContent = "削除";
    deleteButton.className = "delete-button";

    deleteButton.addEventListener("click", () => {
      const confirmed = confirm(
        "「" + kit.name + "」を削除しますか？"
      );

      if (!confirmed) {
        return;
      }

      kits = kits.filter(
        savedKit => savedKit.id !== kit.id
      );

      saveKits();
      displayKits();
    });

    item.append(
      title,
      maker,
      grade,
      barcode,
      price,
      purchaseDate,
      statusLabel,
      statusSelect,
      deleteButton
    );
        kitList.appendChild(item);
  });

  totalCount.textContent = kits.length;

  resultCount.textContent =
    filteredKits.length + " 件表示";
}

// 商品登録
form.addEventListener("submit", async event => {
  event.preventDefault();

  // カメラが起動中なら停止
  await stopBarcodeScanner();

  const name = nameInput.value;
  const maker = makerInput.value;
  const grade = document.getElementById("grade").value;
  const status = document.getElementById("status").value;
  const price = document.getElementById("price").value;

  const barcode = barcodeInput.value.trim();

  const purchaseDate =
    document.getElementById("purchaseDate").value;

  const file = imageInput.files[0];

  let imageData = "";

  if (file) {
    try {
      imageData = await compressImage(file);
    } catch (error) {
      alert("画像の処理に失敗しました。");
      return;
    }
  }

  const newKit = {
    id: Date.now().toString(),
    name,
    maker,
    grade,
    status,
    barcode,
    price,
    purchaseDate,
    image: imageData
  };

  kits.push(newKit);

  if (!saveKits()) {
    kits.pop();
    return;
  }

  form.reset();

  imagePreview.src = "";
  imagePreviewContainer.hidden = true;

  displayKits();
});

// バックアップ
backupButton.addEventListener("click", () => {
  const backupData = {
    appName: "プラモデル在庫管理",
    version: 2,
    createdAt: new Date().toISOString(),
    kits,
    makers
  };

  const json = JSON.stringify(
    backupData,
    null,
    2
  );

  const blob = new Blob(
    [json],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  const date = new Date()
    .toISOString()
    .slice(0, 10);

  link.href = url;
  link.download =
    "model-kit-backup-" + date + ".json";

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
});

// バックアップから復元
restoreFile.addEventListener("change", async () => {
  const file = restoreFile.files[0];

  if (!file) {
    return;
  }

  try {
    const text = await file.text();
    const backupData = JSON.parse(text);

    if (
      !backupData ||
      !Array.isArray(backupData.kits)
    ) {
      alert("このファイルはバックアップ形式ではありません。");
      return;
    }

    const validData = backupData.kits.every(kit =>
      kit &&
      typeof kit.name === "string" &&
      typeof kit.id === "string"
    );

    if (!validData) {
      alert("バックアップ内の商品データに問題があります。");
      return;
    }

    const confirmed = confirm(
      "バックアップから復元しますか？\n\n" +
      "現在の在庫 " + kits.length + " 件は置き換えられ、\n" +
      "バックアップの " + backupData.kits.length +
      " 件が登録されます。"
    );

    if (!confirmed) {
      return;
    }

    const previousKits = kits;

    kits = backupData.kits;

    // メーカー一覧がない旧バックアップにも対応
    if (Array.isArray(backupData.makers)) {
      makers = backupData.makers.filter(
        maker => typeof maker === "string"
      );
    } else {
      makers = [];

      backupData.kits.forEach(kit => {
        if (kit.maker && !makers.includes(kit.maker)) {
          makers.push(kit.maker);
        }
      });
    }

    // 商品側にあるメーカーも一覧へ追加
    kits.forEach(kit => {
      if (kit.maker && !makers.includes(kit.maker)) {
        makers.push(kit.maker);
      }
    });

    saveMakers();
    updateMakerSelect();
    displayMakers();

    if (!saveKits()) {
      kits = previousKits;
      return;
    }

    displayKits();

    alert("バックアップから復元しました。");

  } catch (error) {
    alert(
      "バックアップを読み込めませんでした。\n" +
      "ファイルが正しいか確認してください。"
    );
  } finally {
    restoreFile.value = "";
  }
});

// 検索・絞り込み
search.addEventListener("input", displayKits);
gradeFilter.addEventListener("change", displayKits);
statusFilter.addEventListener("change", displayKits);

// 初期表示
updateMakerSelect();
displayMakers();
displayKits();