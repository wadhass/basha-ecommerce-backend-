// const  mongoose = require('mongoose');

// const productSchema = new mongoose.Schema({
//     name: {
//         type: String, required: true
//     },
//     category : String,
//     description : String,
//     price : {
//         type: Number, required: true
//     },
//     oldPrice : Number,
//     image : String,
//     color : String,
//     rating : {
//         type: Number, default: 0
//     },
//     author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }

// })

// const Product = mongoose.model('Product', productSchema);

// module.exports = Product;





const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name:        { type: String, required: true, trim: true },
  category:    { type: String, trim: true },
  description: { type: String, trim: true },
  price:       { type: Number, required: true, min: 0 },
  oldPrice:    { type: Number, min: 0 },
  image:       { type: String, trim: true },
  images:      [{ type: String, trim: true }],
  color:       { type: String, trim: true },
  rating:      { type: Number, default: 0, min: 0, max: 5 },
  stock:       { type: Number, default: 0, min: 0 },
  featured:    { type: Boolean, default: false },
  isActive:    { type: Boolean, default: true },
  author:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

module.exports = mongoose.model('Product', productSchema);


// const mongoose = require('mongoose');

// const productSchema = new mongoose.Schema({
//     name: {
//         type: String,
//         required: true
//     },
//     category: String,
//     description: String,
//     price: {
//         type: Number,
//         required: true
//     },
//     oldPrice: Number,
//     image: String,
//     color: String,
//     rating: {
//         type: Number,
//         default: 0
//     },
//     author: {
//         type: mongoose.Schema.Types.ObjectId,
//         ref: 'User',
//         required: true
//     }
// });

// const Product = mongoose.model('Product', productSchema);

// module.exports = Product;



