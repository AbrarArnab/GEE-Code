RF
var S2 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
             .filterBounds(ROI)
             .filterDate('2023-01-01', '2023-08-31')
             .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20))
             .median()
             .clip(ROI);

// Select the bands for classification
var bands = ['B2', 'B3', 'B4', 'B8']; // Blue, Green, Red, NIR
var image = S2.select(bands);

// Visualize the image
Map.centerObject(ROI, 10);
Map.addLayer(image, {bands: ['B4', 'B3', 'B2'], min: 0, max: 3000}, 'RGB');

var training = Builtuparea.merge(Sandyarea).merge(Barrenland).merge(Cropland).merge(Vegetation).merge(Waterbody).merge(Mangrove);
var validRegions = training.filterBounds(image.geometry());
var input = image.select(bands);

var trainImage = input.sampleRegions({
  collection: training,
  properties: ['Class'],
  scale: 30
});

var trainData = trainImage.randomColumn();
var trainSet = trainData.filter(ee.Filter.lessThan('random', 0.8));
var testSet = trainData.filter(ee.Filter.greaterThanOrEquals('random', 0.8));

// Initialize the Random Forest classifier with fewer trees
var rfClassifier = ee.Classifier.smileRandomForest({
  numberOfTrees: 10 // Reduced number of trees to save memory
}).train({
  features: trainSet,
  classProperty: 'Class',
  inputProperties: bands
});

// Classify the image
var classified = input.classify(rfClassifier);

// Define visualization parameters for the classification result with 6 classes
var classVisParams = {
  min: 0,
  max: 6,
  palette: ['d63000', 'fdffab', 'ff8083', '97ff11', '27dd46', '00a5ff', '178826']
};

// Display the classified image
Map.addLayer(classified, classVisParams, 'RF-Classification');

// Add the classification result to the map
Map.addLayer(classified, classVisParams, 'Random Forest Classification - ROI');


// Export the RF classified image as GeoTIFF for ArcGIS
Export.image.toDrive({
  image: classified,
  description: 'Sandwip_RF_LULC',
  fileNamePrefix: 'Sandwip_RF_LULC',
  region: ROI,
  scale: 10,          // Sentinel-2 native resolution
  crs: 'EPSG:4326',   // Easy to use in ArcGIS
  maxPixels: 1e13
});
CART
// Load the Sentinel-2 image collection
var S2 = ee.ImageCollection("COPERNICUS/S2_SR")
             .filterBounds(ROI)
             .filterDate('2025-01-01', '2025-10-31')
             .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20))
             .median()
             .clip(ROI);

// Select the bands for classification
var bands = ['B2', 'B3', 'B4', 'B8']; // Blue, Green, Red, NIR
var image = S2.select(bands);

// Visualize the image
Map.centerObject(ROI, 10);
Map.addLayer(image, {bands: ['B4', 'B3', 'B2'], min: 0, max: 3000}, 'RGB');

// Merge training data from different classes
var training = Builtuparea.merge(Sandyarea).merge(Barrenland).merge(Cropland)
                         .merge(Vegetation).merge(Waterbody).merge(Mangrove);
var validRegions = training.filterBounds(image.geometry());

var input = image.select(bands);

// Sample training data from the image using the merged training regions
var trainImage = input.sampleRegions({
  collection: training,
  properties: ['Class'],
  scale: 30
});

// Randomly split the training data into training and testing sets
var trainData = trainImage.randomColumn();
var trainSet = trainData.filter(ee.Filter.lessThan('random', 0.8));
var testSet = trainData.filter(ee.Filter.greaterThanOrEquals('random', 0.8));

// Train the CART classifier
var cartClassifier = ee.Classifier.smileCart().train({
  features: trainSet,
  classProperty: 'Class',
  inputProperties: bands
});

// Classify the image using the CART classifier
var classifiedCart = input.classify(cartClassifier);
Map.addLayer(classifiedCart, {min: 1, max: 7, palette: ['d63000', 'fdffab', 'ff8083', '97ff11', '27dd46', '00a5ff', '178826']}, 'CART Classification');

var chart = ui.Chart.image.byClass({
      image: ee.Image.pixelArea().multiply(1e-6).addBands( classifiedCart.rename("Classification")), 
      classBand:'Classification',
      region: ROI,
      reducer: ee.Reducer.sum(),
      scale: 30,
      classLabels: ['Builtuparea','Sandyarea','Barrenland','Cropland','Vegetation','Waterbody','Mangrove']}).setOptions ({
            title: 'Sandwip_2023 by Landsat 8 Data',
            vAxis: {title: 'Area (skm)'},
            hAxis: {title: 'Land Use Category'},
            colors: [ 'd63000', 'fdffab', 'ff8083', '97ff11', '27dd46', '00a5ff', '178826']
})
print(chart);
