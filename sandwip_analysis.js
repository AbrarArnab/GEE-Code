SVM
// Load the Sentinel-2 image collection
var S2 = ee.ImageCollection("COPERNICUS/S2_SR")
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


// Initialize the SVM classifier
var svmClassifier = ee.Classifier.libsvm({
  kernelType: 'RBF', // Radial Basis Function kernel
  cost: 10           // Regularization parameter
}).train({
  features: trainSet,
  classProperty: 'Class',
  inputProperties: bands
});

// Classify the image using the SVM classifier
var classifiedSVM = input.classify(svmClassifier);

// Define visualization parameters for the classification result with 6 classes
var classVisParams = {
  min: 0,
  max: 6,
  palette: ['d63000', 'fdffab', 'ff8083', '97ff11', '27dd46', '00a5ff', '178826']
};

// Add the SVM classification result to the map
Map.addLayer(classifiedSVM, classVisParams, 'SVM Classification - ROI');

// Define a function to create the legend
function addLegend(title, palette, labels) {
  var legend = ui.Panel({
    style: {
      position: 'bottom-left',
      padding: '8px 15px'
    }
  });

  var legendTitle = ui.Label({
    value: title,
    style: {
      fontWeight: 'bold',
      fontSize: '18px',
      margin: '0 0 4px 0',
      padding: '0'
    }
  });

  legend.add(legendTitle);

  var makeRow = function(color, name) {
    var colorBox = ui.Label({
      style: {
        backgroundColor: color,
        padding: '8px',
        margin: '0 0 4px 0'
      }
    });

    var description = ui.Label({
      value: name,
      style: {margin: '0 0 4px 6px'}
    });

    return ui.Panel({
      widgets: [colorBox, description],
      layout: ui.Panel.Layout.Flow('horizontal')
    });
  };

  for (var i = 0; i < palette.length; i++) {
    legend.add(makeRow(palette[i], labels[i]));
  }

  Map.add(legend);
}

// Define the palette and labels for the classes
var classPalette = ['d63000', 'fdffab', 'ff8083', '97ff11', '27dd46', '00a5ff', '178826'];
var classLabels = ['Built-up Area', 'Sandy Area', 'Barren Land', 'Cropland', 'Vegetation', 'Waterbody', 'Mangrove'];

// Add the legend to the map
addLegend('LULC of Sandwip,Bangladesh', classPalette, classLabels);

// Export the classified image as GeoTIFF for ArcGIS
Export.image.toDrive({
  image: classifiedSVM,
  description: 'Sandwip_LULC_SVM',
  fileNamePrefix: 'Sandwip_LULC_SVM',
  region: ROI,
  scale: 10,          // Sentinel-2 spatial resolution
  crs: 'EPSG:4326',   // Common CRS for GIS work
  maxPixels: 1e13
});
