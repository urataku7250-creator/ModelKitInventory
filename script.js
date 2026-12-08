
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

const backupButton = document.getElementById("backupButton");
const restoreFile = document.getElementById("restoreFile");

const STORAGE_KEY = "modelKitInventory";

const statusOptions = [
  "未製作",
  "製作中",
  "完成"
];

// 保存されているデータを読み込む
let kits = JSON.parse(
  localStorage.getItem(STORAGE_KEY) || "[]"
);

// データを保存する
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

// 画像を縮小・圧縮する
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

// 画像を選択したときのプレビュー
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

// 在庫一覧を表示
function displayKits() {
  kitList.innerHTML = "";

  const filteredKits = getFilteredKits();

  filteredKits.forEach(kit => {
    const item = document.createElement("div");
    item.className = "kit-item";

    // 商品画像
    if (kit.image) {
      const image = document.createElement("img");

      image.src = kit.image;
      image.alt = kit.name;
      image.className = "kit-image";

      item.appendChild(image);
    }

    // 商品名
    const title = document.createElement("h3");
    title.textContent = kit.name;

    // メーカー
    const maker = document.createElement("p");
    maker.textContent =
      "メーカー：" + (kit.maker || "未登録");

    // グレード
    const grade = document.createElement("p");
    grade.textContent = "グレード：" + kit.grade;

    // 価格
    const price = document.createElement("p");

    if (kit.price !== "" && kit.price != null) {
      price.textContent =
        "購入価格：" +
        Number(kit.price).toLocaleString() +
        "円";
    } else {
      price.textContent = "購入価格：未登録";
    }

    // 購入日
    const purchaseDate = document.createElement("p");

    purchaseDate.textContent =
      "購入日：" + (kit.purchaseDate || "未登録");

    // 製作状況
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

    // 削除ボタン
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

  const name = document.getElementById("name").value;
  const maker = document.getElementById("maker").value;
  const grade = document.getElementById("grade").value;
  const status = document.getElementById("status").value;
  const price = document.getElementById("price").value;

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

// バックアップを作成
backupButton.addEventListener("click", () => {
  const backupData = {
    appName: "プラモデル在庫管理",
    version: 1,
    createdAt: new Date().toISOString(),
    kits: kits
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

  // ダウンロード処理の後にURLを解放
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
});

// バックアップファイルから復元
restoreFile.addEventListener("change", async () => {
  const file = restoreFile.files[0];

  if (!file) {
    return;
  }

  try {
    const text = await file.text();
    const backupData = JSON.parse(text);

    // バックアップ形式を確認
    if (
      !backupData ||
      !Array.isArray(backupData.kits)
    ) {
      alert("このファイルはバックアップ形式ではありません。");
      return;
    }

    // 商品データの最低限の形式を確認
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
    // 同じファイルを再度選択できるようにする
    restoreFile.value = "";
  }
});

// 検索・絞り込みイベント
search.addEventListener("input", displayKits);
gradeFilter.addEventListener("change", displayKits);
statusFilter.addEventListener("change", displayKits);

// 初期表示
displayKits();
