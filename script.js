// Read the saved arrays when the application starts.
let ingredients = JSON.parse(localStorage.getItem("ingredients")) || [];
let recipes = JSON.parse(localStorage.getItem("recipes")) || [];
let app = document.querySelector("#app");
let units = ["unit", "tsp", "tbsp", "cup", "ml", "g", "oz"];
let scale = 1;

// Save both arrays so changes survive closing the browser.
function saveData() {
  localStorage.setItem("ingredients", JSON.stringify(ingredients));
  localStorage.setItem("recipes", JSON.stringify(recipes));
}

// Find an ingredient using its unique ID.
function findIngredient(id) {
  return ingredients.find(item => item.id === id);
}

// Convert volume to milliliters and weight to grams before converting back.
function convert(quantity, from, to) {
  if (from === to) return quantity;
  let volume = { tsp: 5, tbsp: 15, cup: 240, ml: 1 };
  let weight = { g: 1, oz: 28.349523125 };
  if (volume[from] && volume[to]) return quantity * volume[from] / volume[to];
  if (weight[from] && weight[to]) return quantity * weight[from] / weight[to];
  return null;
}

// Display common fractions when a quantity is close to one.
function formatQuantity(quantity) {
  let whole = Math.floor(quantity);
  let fraction = quantity - whole;
  let values = [1/8, 1/4, 1/3, 1/2, 2/3, 3/4, 7/8];
  let labels = ["1/8", "1/4", "1/3", "1/2", "2/3", "3/4", "7/8"];
  for (let i = 0; i < values.length; i++) {
    if (Math.abs(fraction - values[i]) < 0.005) {
      if (whole === 0) return labels[i];
      return whole + " " + labels[i];
    }
  }
  return String(Math.round(quantity * 1000) / 1000);
}
function amountText(quantity, unit) {
  if (unit === "unit" && quantity !== 1) unit = "units";
  return formatQuantity(quantity) + " " + unit;
}

// Create text elements safely rather than inserting user input as HTML.
function addText(parent, tag, value, className = "") {
  let element = document.createElement(tag);
  element.textContent = value;
  element.className = className;
  parent.appendChild(element);
  return element;
}
function addButton(parent, label, action, className = "") {
  let button = addText(parent, "button", label, className);
  button.type = "button";
  button.addEventListener("click", action);
  return button;
}
function fillUnits(select, allowUnit) {
  select.innerHTML = "";
  for (let unit of units) {
    if (unit !== "unit" || allowUnit) {
      let option = addText(select, "option", unit);
      option.value = unit;
    }
  }
}
function showHome() {
  app.innerHTML = `<section><h2>Welcome to your kitchen</h2><p>Manage your pantry and recipes. Cook a recipe to automatically subtract ingredients.</p><div class="actions" id="homeActions"></div></section>`;
  addButton(document.querySelector("#homeActions"), "Browse recipes", showRecipes);
  addButton(document.querySelector("#homeActions"), "Manage pantry", showIngredients);
}

// Display pantry ingredients in ascending quantity order and filter by name.
function showIngredients() {
  app.innerHTML = `<h2>Pantry ingredients</h2><button id="newIngredient">Add ingredient</button><label for="search">Search ingredients</label><input id="search" placeholder="Search by name"><div id="ingredientList"></div>`;
  document.querySelector("#newIngredient").onclick = () => ingredientForm();
  document.querySelector("#search").oninput = renderIngredients;
  renderIngredients();
}
function renderIngredients() {
  let list = document.querySelector("#ingredientList");
  let search = document.querySelector("#search").value.toLowerCase();
  list.innerHTML = "";
  let sorted = ingredients.filter(item => item.name.toLowerCase().includes(search));
  sorted.sort((a, b) => a.quantity - b.quantity);
  if (sorted.length === 0) addText(list, "p", "No matching ingredients.");
  for (let item of sorted) {
    let card = document.createElement("section");
    list.appendChild(card);
    let low = item.type === "discrete" ? item.quantity < 3 : item.quantity < 1;
    addText(card, "h3", item.name, low ? "low" : "");
    addText(card, "p", amountText(item.quantity, item.unit), low ? "quantity" : "");
    let actions = document.createElement("div");
    actions.className = "actions";
    card.appendChild(actions);
    addButton(actions, "Top up / Edit", () => ingredientForm(item.id));
    addButton(actions, "Delete", () => {
      if (confirm("Delete this ingredient? Recipes using it will show it as missing.")) {
        ingredients = ingredients.filter(entry => entry.id !== item.id);
        saveData();
        renderIngredients();
      }
    }, "danger");
  }
}

// Add an ingredient or edit its name, stock and package top-up.
function ingredientForm(id) {
  let item = findIngredient(id);
  app.innerHTML = `<h2 id="ingredientTitle"></h2><form id="ingredientForm">
    <label for="ingredientName">Name</label><input id="ingredientName" required>
    <label for="type">Type</label><select id="type"><option value="measured">Measured</option><option value="discrete">Discrete</option></select>
    <small>Discrete ingredients are counted as whole items. Measured ingredients use cooking units.</small>
    <label for="stock">Current / starting quantity</label><input id="stock" type="number" min="0" step="any" value="0" required>
    <div id="canonicalSection"><label for="canonical">Canonical unit</label><select id="canonical"></select></div>
    <label for="packageMode">Add package amount</label><select id="packageMode"><option value="direct">Direct quantity</option><option value="servings">Number of servings</option></select>
    <label for="packageQty">Package quantity</label><input id="packageQty" type="number" min="0" step="any" value="0" required>
    <div id="servingSection"><label for="servingSize">Amount per serving</label><input id="servingSize" type="number" min="0.000001" step="any" value="1" required><small>Package quantity × amount per serving.</small></div>
    <div id="packageUnitSection"><label for="packageUnit">Package / serving unit</label><select id="packageUnit"></select></div>
    <p class="actions"><button type="submit">Save ingredient</button><button type="button" id="cancelIngredient">Cancel</button></p></form>`;
  let name = document.querySelector("#ingredientName");
  let type = document.querySelector("#type");
  let stock = document.querySelector("#stock");
  let canonical = document.querySelector("#canonical");
  let mode = document.querySelector("#packageMode");
  let packageQty = document.querySelector("#packageQty");
  let packageUnit = document.querySelector("#packageUnit");
  fillUnits(canonical, false);
  fillUnits(packageUnit, false);
  document.querySelector("#ingredientTitle").textContent = item ? "Top Up: " + item.name : "Add ingredient";
  if (item) {
    name.value = item.name;
    type.value = item.type;
    stock.value = item.quantity;
    if (item.type === "measured") canonical.value = item.unit;
    // Keep the existing measurement basis so recipe references remain consistent.
    type.disabled = true;
    canonical.disabled = true;
  }
  packageUnit.value = canonical.value;
  function updateSections() {
    let discrete = type.value === "discrete";
    document.querySelector("#canonicalSection").hidden = discrete;
    document.querySelector("#packageUnitSection").hidden = discrete;
    mode.disabled = discrete;
    if (discrete) mode.value = "direct";
    document.querySelector("#servingSection").hidden = mode.value !== "servings";
    stock.step = discrete ? "1" : "any";
    packageQty.step = discrete ? "1" : "any";
  }
  type.onchange = updateSections;
  mode.onchange = updateSections;
  canonical.onchange = () => { packageUnit.value = canonical.value; };
  updateSections();
  document.querySelector("#cancelIngredient").onclick = showIngredients;
  document.querySelector("#ingredientForm").onsubmit = event => {
    event.preventDefault();
    if (!name.value.trim()) return alert("Enter an ingredient name.");
    let unit = type.value === "discrete" ? "unit" : canonical.value;
    let extra = Number(packageQty.value);
    if (mode.value === "servings") extra *= Number(document.querySelector("#servingSize").value);
    if (type.value === "measured") extra = convert(extra, packageUnit.value, unit);
    if (extra === null) return alert("Package and canonical units are incompatible.");
    let quantity = Number(stock.value) + extra;
    if (type.value === "discrete") quantity = Math.round(quantity);
    if (!Number.isFinite(quantity) || quantity < 0) return alert("Enter a valid quantity.");
    if (item) {
      item.name = name.value.trim();
      item.quantity = quantity;
    } else {
      ingredients.push({ id: crypto.randomUUID(), name: name.value.trim(), type: type.value, quantity: quantity, unit: unit });
    }
    saveData();
    showIngredients();
  };
}

// Display all saved recipes with view, edit and delete buttons.
function showRecipes() {
  app.innerHTML = `<h2>Recipes</h2><button id="newRecipe">Add recipe</button><div id="recipeList"></div>`;
  document.querySelector("#newRecipe").onclick = () => recipeForm();
  let list = document.querySelector("#recipeList");
  if (recipes.length === 0) addText(list, "p", "No recipes yet.");
  for (let recipe of recipes) {
    let card = document.createElement("section");
    list.appendChild(card);
    addText(card, "h3", recipe.name);
    let actions = document.createElement("div");
    actions.className = "actions";
    card.appendChild(actions);
    addButton(actions, "View", () => { scale = 1; viewRecipe(recipe.id); });
    addButton(actions, "Edit", () => recipeForm(recipe.id));
    addButton(actions, "Delete", () => {
      if (confirm("Delete this recipe?")) {
        recipes = recipes.filter(entry => entry.id !== recipe.id);
        saveData();
        showRecipes();
      }
    }, "danger");
  }
}

// Create a recipe form with any number of ingredient rows.
function recipeForm(id) {
  let recipe = recipes.find(entry => entry.id === id);
  app.innerHTML = `<h2>${recipe ? "Edit recipe" : "Add recipe"}</h2><form id="recipeForm"><label for="recipeName">Name</label><input id="recipeName" required><label for="instructions">Instructions</label><textarea id="instructions" required></textarea><label for="imageUrl">Image URL (optional)</label><input id="imageUrl" type="url"><h3>Ingredients</h3><small>Select pantry ingredients. Add ingredients to your pantry first if needed.</small><div id="rows"></div><button type="button" id="addRow">Add ingredient row</button><p class="actions"><button type="submit">Save recipe</button><button type="button" id="cancelRecipe">Cancel</button></p></form>`;
  if (recipe) {
    document.querySelector("#recipeName").value = recipe.name;
    document.querySelector("#instructions").value = recipe.instructions;
    document.querySelector("#imageUrl").value = recipe.imageUrl;
    for (let entry of recipe.ingredients) addIngredientRow(entry);
  }
  document.querySelector("#addRow").onclick = () => {
    if (ingredients.length === 0) return alert("Add a pantry ingredient first.");
    addIngredientRow();
  };
  document.querySelector("#cancelRecipe").onclick = showRecipes;
  document.querySelector("#recipeForm").onsubmit = event => {
    event.preventDefault();
    let name = document.querySelector("#recipeName").value.trim();
    let instructions = document.querySelector("#instructions").value.trim();
    if (!name || !instructions) return alert("Name and instructions are required.");
    let entries = [];
    for (let row of document.querySelectorAll(".ingredient-row")) {
      let ingredientId = row.querySelector(".ingredient-select").value;
      let quantity = Number(row.querySelector(".recipe-qty").value);
      let unit = row.querySelector(".recipe-unit").value;
      if (!ingredientId || !Number.isFinite(quantity) || quantity <= 0) return alert("Select an ingredient and enter a positive quantity.");
      entries.push({ ingredientId: ingredientId, quantity: quantity, unit: unit });
    }
    let imageUrl = document.querySelector("#imageUrl").value.trim();
    if (recipe) {
      recipe.name = name; recipe.instructions = instructions; recipe.imageUrl = imageUrl; recipe.ingredients = entries;
    } else {
      recipes.push({ id: crypto.randomUUID(), name: name, instructions: instructions, imageUrl: imageUrl, ingredients: entries });
    }
    saveData();
    showRecipes();
  };
}
function addIngredientRow(entry) {
  let row = document.createElement("div");
  row.className = "ingredient-row";
  row.innerHTML = `<select class="ingredient-select" aria-label="Ingredient" required></select><input class="recipe-qty" aria-label="Quantity" type="number" min="0.000001" step="any" value="1" required><select class="recipe-unit" aria-label="Unit"></select>`;
  document.querySelector("#rows").appendChild(row);
  let select = row.querySelector(".ingredient-select");
  let qty = row.querySelector(".recipe-qty");
  let unit = row.querySelector(".recipe-unit");
  for (let item of ingredients) {
    let option = addText(select, "option", item.name);
    option.value = item.id;
  }
  if (entry && !findIngredient(entry.ingredientId)) {
    let option = addText(select, "option", "Missing ingredient");
    option.value = entry.ingredientId;
  }
  fillUnits(unit, true);
  function updateUnit() {
    let item = findIngredient(select.value);
    unit.disabled = !!item && item.type === "discrete";
    if (item) unit.value = item.unit;
  }
  select.onchange = updateUnit;
  if (entry) { select.value = entry.ingredientId; qty.value = entry.quantity; }
  updateUnit();
  if (entry && !unit.disabled) unit.value = entry.unit;
  addButton(row, "Remove", () => row.remove(), "danger");
}

// Round scaled discrete amounts to whole items consistently for display and cooking.
function neededQuantity(entry, item) {
  let quantity = entry.quantity * scale;
  if (item && item.type === "discrete") quantity = Math.round(quantity);
  return quantity;
}
// Combine repeated ingredient entries before checking available stock.
function calculateNeeds(recipe) {
  let totals = {};
  let errors = {};
  for (let entry of recipe.ingredients) {
    let item = findIngredient(entry.ingredientId);
    if (!item) { errors[entry.ingredientId] = "Missing ingredient"; continue; }
    let amount = convert(neededQuantity(entry, item), entry.unit, item.unit);
    if (amount === null) { errors[item.id] = "Unit mismatch: " + item.name; continue; }
    if (!totals[item.id]) totals[item.id] = 0;
    totals[item.id] += amount;
  }
  for (let id in totals) {
    if (totals[id] > findIngredient(id).quantity + 0.000000001) errors[id] = "Insufficient: " + findIngredient(id).name;
  }
  return { totals: totals, errors: errors };
}
function viewRecipe(id) {
  let recipe = recipes.find(entry => entry.id === id);
  app.innerHTML = `<button id="backRecipes">Back to recipes</button><section id="detail"><h2 id="detailName"></h2><div id="recipeImage"></div><h3>Ingredients</h3><div class="actions" id="scales"></div><ul id="needed"></ul><h3>Instructions</h3><p id="detailInstructions" class="instructions"></p><button id="cook">Cook Recipe</button></section>`;
  document.querySelector("#backRecipes").onclick = showRecipes;
  document.querySelector("#detailName").textContent = recipe.name;
  document.querySelector("#detailInstructions").textContent = recipe.instructions;
  if (recipe.imageUrl.startsWith("https://") || recipe.imageUrl.startsWith("http://")) {
    let image = document.createElement("img");
    image.src = recipe.imageUrl;
    image.alt = recipe.name;
    image.onerror = () => image.remove();
    document.querySelector("#recipeImage").appendChild(image);
  }
  let scales = [0.5, 1, 2];
  let labels = ["½x", "1×", "2×"];
  for (let i = 0; i < scales.length; i++) {
    addButton(document.querySelector("#scales"), labels[i], () => { scale = scales[i]; viewRecipe(id); }, scale === scales[i] ? "selected" : "");
  }
  let needs = calculateNeeds(recipe);
  let list = document.querySelector("#needed");
  if (recipe.ingredients.length === 0) addText(list, "li", "No ingredients required.");
  for (let entry of recipe.ingredients) {
    let item = findIngredient(entry.ingredientId);
    let line = document.createElement("li");
    list.appendChild(line);
    addText(line, "span", (item ? item.name : "Missing ingredient") + ": " + amountText(neededQuantity(entry, item), entry.unit), needs.errors[entry.ingredientId] ? "low" : "");
    addText(line, "span", item ? " — have " + amountText(item.quantity, item.unit) : " — not in pantry");
    if (needs.errors[entry.ingredientId]) addText(line, "small", needs.errors[entry.ingredientId]);
  }
  document.querySelector("#cook").onclick = () => cookRecipe(recipe);
}

// Check every ingredient before deducting anything from the pantry.
function cookRecipe(recipe) {
  let needs = calculateNeeds(recipe);
  if (Object.keys(needs.errors).length > 0) {
    alert(Object.values(needs.errors).join("\n"));
    return;
  }
  for (let id in needs.totals) {
    let item = findIngredient(id);
    item.quantity = Math.max(0, item.quantity - needs.totals[id]);
  }
  saveData();
  viewRecipe(recipe.id);
  alert("Meal cooked — pantry updated!");
}

document.querySelector("#homeBtn").onclick = showHome;
document.querySelector("#recipesBtn").onclick = showRecipes;
document.querySelector("#ingredientsBtn").onclick = showIngredients;
showHome();